const express = require("express");
const crypto = require("node:crypto");
const Recovery = require("../models/Recovery");
const Match = require("../models/Match");
const Item = require("../models/Item");
const Notification = require("../models/Notification");
const Verification = require("../models/Verification");
const { requireAuth } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/:matchId", requireAuth, async (req, res) => {
    const match = await Match.findById(req.params.matchId);
    if (!match) return res.status(404).json({ success: false, message: "Recovery not found." });
    if (![match.lostReporterId?.toString(), match.foundReporterId?.toString()].includes(req.user._id.toString()) && req.user.role !== "admin") {
        return res.status(403).json({ success: false, message: "Not authorized to view this recovery." });
    }
    const recovery = await Recovery.findOne({ matchId: match._id }).select("+codeHash");
    res.json({ success: true, recovery: recovery ? {
        status: recovery.status,
        collectionPoint: recovery.collectionPoint,
        expiresAt: recovery.expiresAt,
        codeAttempts: recovery.codeAttempts
    } : null });
});

router.post("/:matchId/confirm", requireAuth, async (req, res) => {
    const match = await Match.findById(req.params.matchId);
    if (!match) return res.status(404).json({ success: false, message: "Match not found." });
    if (req.user.role !== "admin" && match.foundReporterId?.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: "Only the finder or an administrator can confirm handover." });
    }
    const recovery = await Recovery.findOne({ matchId: match._id }).select("+codeHash");
    if (!recovery) return res.status(404).json({ success: false, message: "Recovery is not ready." });
    if (recovery.status === "recovered") return res.status(409).json({ success: false, message: "This handover is already complete." });
    if (recovery.expiresAt && recovery.expiresAt < new Date()) return res.status(410).json({ success: false, message: "Handover code has expired." });
    if (recovery.codeAttempts >= 5) return res.status(429).json({ success: false, message: "Handover attempt limit reached." });
    const provided = String(req.body?.code || "").trim().toUpperCase();
    const hash = crypto.createHash("sha256").update(provided).digest("hex");
    if (!recovery.codeHash || !crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(recovery.codeHash))) {
        await Recovery.updateOne(
            { _id: recovery._id, status: "ready_for_collection", codeAttempts: { $lt: 5 } },
            { $inc: { codeAttempts: 1 } }
        );
        return res.status(400).json({ success: false, message: "Invalid handover code.", attemptsRemaining: Math.max(0, 5 - recovery.codeAttempts) });
    }
    const completed = await Recovery.findOneAndUpdate(
        {
            _id: recovery._id,
            status: "ready_for_collection",
            codeHash: recovery.codeHash,
            expiresAt: { $gt: new Date() },
            codeAttempts: { $lt: 5 }
        },
        { $set: { status: "recovered" }, $inc: { codeAttempts: 1 } },
        { returnDocument: "after" }
    );
    if (!completed) return res.status(409).json({ success: false, message: "Recovery was already completed or has expired." });
    await Item.updateMany({ _id: { $in: [match.lostItemId, match.foundItemId] } }, { $set: { status: "recovered" } });
    await Match.updateMany({ $or: [{ lostItemId: match.lostItemId }, { foundItemId: match.foundItemId }] }, { $set: { status: "recovered" } });
    await Verification.updateMany({ matchId: { $ne: match._id, $exists: true }, claimantId: match.lostReporterId }, { $set: { status: "rejected" } });
    for (const userId of [match.lostReporterId, match.foundReporterId].filter(Boolean)) {
        await Notification.create({ userId, type: "item_recovered", title: "Item recovered", message: "The authorized handover was completed successfully.", relatedMatchId: match._id });
    }
    res.json({ success: true, status: "recovered" });
});

module.exports = router;

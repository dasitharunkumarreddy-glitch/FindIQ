const express = require("express");
const crypto = require("node:crypto");
const Match = require("../models/Match");
const Item = require("../models/Item");
const Verification = require("../models/Verification");
const Recovery = require("../models/Recovery");
const Notification = require("../models/Notification");
const { requireAuth } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/review-queue", requireAuth, async (req, res) => {
    const matches = await Match.find(req.user.role === "admin"
        ? { status: "under_review" }
        : { status: "under_review", foundReporterId: req.user._id }).sort({ updatedAt: -1 });
    const verifications = await Verification.find({ matchId: { $in: matches.map((match) => match._id) } });
    const items = await Item.find({ _id: { $in: matches.flatMap((match) => [match.lostItemId, match.foundItemId]) } });
    const byId = new Map(items.map((item) => [item._id.toString(), item]));
    const byMatch = new Map(verifications.map((verification) => [verification.matchId.toString(), verification]));
    res.json({
        success: true,
        claims: matches.map((match) => {
            const verification = byMatch.get(match._id.toString());
            return {
                matchId: match._id,
                lostItem: byId.get(match.lostItemId.toString())?.itemName,
                foundItem: byId.get(match.foundItemId.toString())?.itemName,
                score: match.overallScore,
                answers: verification?.submittedAnswers || [],
                status: verification?.status || "pending",
                attemptCount: verification?.attemptCount || 0
            };
        })
    });
});

router.post("/:matchId/start", requireAuth, async (req, res) => {
    const match = await Match.findById(req.params.matchId);
    if (!match) return res.status(404).json({ success: false, message: "Match not found." });
    if (match.lostReporterId?.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: "Only the lost-item reporter may start verification." });
    }
    if (["under_review", "approved", "recovered"].includes(match.status)) {
        return res.status(409).json({ success: false, message: "This match is already under review or resolved." });
    }
    const found = await Item.findById(match.foundItemId);
    const privateEvidence = String(found?.privateDistinguishingDetails || "").trim();
    let question = "Describe any distinctive details you remember about the item.";
    if (/scratch|scuff|dent|mark/i.test(privateEvidence)) question = "Describe any scratches, marks or dents and where they are located.";
    else if (/sticker|decal|decoration|keychain/i.test(privateEvidence)) question = "Describe any sticker, decoration or accessory attached to the item.";
    else if (/pocket|inside|interior/i.test(privateEvidence)) question = "Describe a feature of the item's interior or pockets.";
    else if (/color|colour/i.test(privateEvidence)) question = "Describe the item's less-visible colour details.";
    const questions = [{ question, source: privateEvidence ? "private_found_details" : "manual_review" }];
    let verification = await Verification.findOne({ matchId: match._id, claimantId: req.user._id });
    if (!verification) {
        verification = await Verification.create({ matchId: match._id, claimantId: req.user._id, questions });
    }
    match.status = "verification_pending";
    await match.save();
    res.json({ success: true, verification: {
        _id: verification._id,
        questions: verification.questions,
        attemptCount: verification.attemptCount,
        status: verification.status
    } });
});

router.post("/:matchId/submit", requireAuth, async (req, res) => {
    const match = await Match.findById(req.params.matchId);
    if (!match) return res.status(404).json({ success: false, message: "Match not found." });
    if (match.lostReporterId?.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: "Only the claimant may submit answers." });
    }
    const verification = await Verification.findOne({ matchId: match._id, claimantId: req.user._id });
    if (!verification) return res.status(404).json({ success: false, message: "Start verification first." });
    if (verification.attemptCount >= 3) return res.status(429).json({ success: false, message: "Verification attempt limit reached." });
    const answers = Array.isArray(req.body?.answers) ? req.body.answers.slice(0, 10) : [];
    const submittedAnswers = verification.questions.map((question, index) => ({
        question: question.question,
        answer: String(answers[index]?.answer || "").trim()
    }));
    if (submittedAnswers.some((answer) => !answer.answer)) {
        return res.status(400).json({ success: false, message: "Answer every ownership question." });
    }
    verification.submittedAnswers = submittedAnswers;
    verification.attemptCount += 1;
    verification.status = "manual_review";
    verification.internalEvaluation = {
        score: 0,
        summary: "Answer similarity is insufficient for automatic ownership approval.",
        reviewRequired: true
    };
    await verification.save();
    match.status = "under_review";
    await match.save();
    const adminUsers = await require("../models/User").find({ role: "admin" }).select("_id");
    for (const userId of [match.foundReporterId, ...adminUsers.map((user) => user._id)].filter(Boolean)) {
        await Notification.create({
            userId,
            type: "claim_submitted",
            title: "Ownership claim submitted",
            message: "A claimant submitted answers that require authorized review.",
            relatedMatchId: match._id
        });
    }
    res.json({ success: true, status: verification.status, remainingAttempts: Math.max(0, 3 - verification.attemptCount) });
});

router.post("/:matchId/review", requireAuth, async (req, res) => {
    const match = await Match.findById(req.params.matchId);
    if (!match) return res.status(404).json({ success: false, message: "Match not found." });
    const canReview = req.user.role === "admin" || match.foundReporterId?.toString() === req.user._id.toString();
    if (!canReview) return res.status(403).json({ success: false, message: "Not authorized to review this claim." });
    if (match.lostReporterId?.toString() === req.user._id.toString()) {
        return res.status(403).json({ success: false, message: "Users cannot approve their own claims." });
    }
    const decision = req.body?.decision;
    if (!["approved", "rejected"].includes(decision)) return res.status(400).json({ success: false, message: "Decision must be approved or rejected." });
    const verification = await Verification.findOne({ matchId: match._id });
    if (!verification) return res.status(404).json({ success: false, message: "Verification not found." });
    if (!["manual_review", "submitted"].includes(verification.status)) {
        return res.status(409).json({ success: false, message: "This claim is not awaiting review." });
    }
    verification.reviewerId = req.user._id;
    verification.status = decision;
    await verification.save();
    match.status = decision;
    await match.save();
    let handoverCode = "";
    if (decision === "approved") {
        const recovery = await Recovery.findOneAndUpdate(
            { matchId: match._id },
            { $setOnInsert: { claimantId: match.lostReporterId, authorizedFinderId: match.foundReporterId, status: "approved" } },
            { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
        );
        const code = crypto.randomBytes(6).toString("base64url").toUpperCase();
        recovery.codeHash = crypto.createHash("sha256").update(code).digest("hex");
        recovery.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
        recovery.status = "ready_for_collection";
        await recovery.save();
        handoverCode = code;
        for (const userId of [match.lostReporterId, match.foundReporterId].filter(Boolean)) {
            await Notification.create({ userId, type: "claim_approved", title: "Claim approved", message: "The claim was approved and recovery instructions are available.", relatedMatchId: match._id });
        }
    } else {
        await Notification.create({ userId: match.lostReporterId, type: "claim_rejected", title: "Claim rejected", message: "The authorized reviewer rejected this ownership claim.", relatedMatchId: match._id });
    }
    res.json({ success: true, status: decision, handoverCode: handoverCode || undefined });
});

module.exports = router;

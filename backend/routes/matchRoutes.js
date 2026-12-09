const express = require("express");
const Match = require("../models/Match");
const Item = require("../models/Item");
const { requireAuth } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", requireAuth, async (req, res) => {
    const matches = await Match.find({
        $or: [{ lostReporterId: req.user._id }, { foundReporterId: req.user._id }]
    }).sort({ overallScore: -1, createdAt: -1 });
    const itemIds = [...new Set(matches.flatMap((match) => [match.lostItemId.toString(), match.foundItemId.toString()]))];
    const items = await Item.find({ _id: { $in: itemIds } });
    const itemMap = new Map(items.map((item) => [item._id.toString(), item]));
    const safePreview = (item) => item ? {
        _id: item._id,
        itemName: item.itemName,
        category: item.category,
        reportType: item.reportType,
        color: item.color,
        brand: item.brand,
        location: item.location,
        eventDate: item.eventDate,
        status: item.status,
        hasImage: item.hasImage
    } : null;
    res.json({
        success: true,
        matches: matches.map((match) => ({
            _id: match._id,
            overallScore: match.overallScore,
            scoreBreakdown: match.scoreBreakdown,
            evidenceSummary: match.evidenceSummary,
            evidenceCoverage: match.evidenceCoverage,
            matchingMode: match.matchingMode,
            status: match.status,
            lostItem: safePreview(itemMap.get(match.lostItemId.toString())),
            foundItem: safePreview(itemMap.get(match.foundItemId.toString())),
            createdAt: match.createdAt,
            canReview: match.foundReporterId?.toString() === req.user._id.toString() || req.user.role === "admin"
        }))
    });
});

router.get("/activity", requireAuth, async (req, res) => {
    const AgentActivity = require("../models/AgentActivity");
    let itemIds = [];
    if (req.user.role !== "admin") {
        const ownedItems = await Item.find({ reportedBy: req.user._id }).select("_id");
        itemIds = ownedItems.map((item) => item._id);
    }
    const filter = req.user.role === "admin" ? {} : { itemId: { $in: itemIds } };
    const activities = await AgentActivity.find(filter).sort({ createdAt: -1 }).limit(100);
    res.json({ success: true, activities });
});

module.exports = router;

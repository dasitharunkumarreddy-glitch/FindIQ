const express = require("express");
const Notification = require("../models/Notification");
const { requireAuth } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", requireAuth, async (req, res) => {
    const notifications = await Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(100);
    res.json({ success: true, notifications });
});

router.get("/unread-count", requireAuth, async (req, res) => {
    const count = await Notification.countDocuments({ userId: req.user._id, isRead: false });
    res.json({ success: true, count });
});

router.patch("/read-all", requireAuth, async (req, res) => {
    await Notification.updateMany({ userId: req.user._id, isRead: false }, { $set: { isRead: true } });
    res.json({ success: true });
});

router.patch("/:id/read", requireAuth, async (req, res) => {
    await Notification.updateOne({ _id: req.params.id, userId: req.user._id }, { $set: { isRead: true } });
    res.json({ success: true });
});

module.exports = router;

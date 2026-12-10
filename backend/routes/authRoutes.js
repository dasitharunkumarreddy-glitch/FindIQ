const express = require("express");
const bcrypt = require("bcryptjs");
const rateLimit = require("express-rate-limit");
const User = require("../models/User");
const { requireAuth, requireFirebaseAuth } = require("../middleware/authMiddleware");
const { logSafeError } = require("../utils/safeErrorLog");

const router = express.Router();
const provisioningLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: process.env.NODE_ENV === "production" ? 5 : 20,
    standardHeaders: "draft-7",
    legacyHeaders: false
});

function safeUser(user) {
    return { id: user._id, name: user.name, email: user.email, role: user.role };
}

router.post("/provision", provisioningLimiter, requireFirebaseAuth, async (req, res, next) => {
    try {
        const uid = req.firebaseUser.uid;
        const existingUser = await User.findOne({ firebaseUid: uid });
        if (existingUser) return res.json({ success: true, user: safeUser(existingUser) });

        const email = String(req.firebaseUser.email || "").trim().toLowerCase();
        if (!email) return res.status(400).json({ success: false, message: "A verified email address is required." });
        const legacyUser = await User.findOne({ email });
        if (legacyUser) {
            return res.status(409).json({
                success: false,
                code: "LEGACY_ACCOUNT_CONFLICT",
                message: "An existing FindIQ account uses this email. Link it by confirming its existing password."
            });
        }
        const name = String(req.firebaseUser.name || email.split("@")[0]).trim().slice(0, 100);
        const user = await User.create({ firebaseUid: uid, name: name || "FindIQ user", email, role: "user" });
        return res.status(201).json({ success: true, user: safeUser(user) });
    } catch (error) {
        if (error.code === 11000) {
            logSafeError("auth_profile_duplicate_key", error, { operation: "provision" });
            try {
                const user = await User.findOne({ firebaseUid: req.firebaseUser.uid });
                if (user) return res.json({ success: true, user: safeUser(user) });
                const email = String(req.firebaseUser.email || "").trim().toLowerCase();
                if (email && await User.findOne({ email })) {
                    return res.status(409).json({
                        success: false,
                        code: "LEGACY_ACCOUNT_CONFLICT",
                        message: "An existing FindIQ account uses this email. Link it by confirming its existing password."
                    });
                }
                return res.status(409).json({
                    success: false,
                    message: "The FindIQ profile could not be provisioned. Please retry."
                });
            } catch (lookupError) {
                return next(lookupError);
            }
        }
        return next(error);
    }
});

router.post("/link-legacy", provisioningLimiter, requireFirebaseAuth, async (req, res, next) => {
    try {
        const uid = req.firebaseUser.uid;
        const linkedUser = await User.findOne({ firebaseUid: uid });
        if (linkedUser) return res.json({ success: true, user: safeUser(linkedUser) });

        const email = String(req.firebaseUser.email || "").trim().toLowerCase();
        const user = await User.findOne({ email }).select("+passwordHash +firebaseUid");
        if (!user) {
            return res.status(404).json({ success: false, message: "No legacy FindIQ account was found for this verified email." });
        }
        if (user.firebaseUid && user.firebaseUid !== uid) {
            return res.status(409).json({ success: false, message: "This FindIQ account is linked to another Firebase identity." });
        }
        if (!user.passwordHash) {
            return res.status(409).json({ success: false, message: "This legacy account cannot be linked with a password. Contact the FindIQ administrator." });
        }
        const password = String(req.body?.legacyPassword || "");
        if (!password || !(await bcrypt.compare(password, user.passwordHash))) {
            return res.status(401).json({ success: false, message: "The existing FindIQ password is incorrect." });
        }
        user.firebaseUid = uid;
        await user.save();
        return res.json({ success: true, user: safeUser(user) });
    } catch (error) {
        return next(error);
    }
});

router.get("/me", requireAuth, (req, res) => {
    res.json({ success: true, user: safeUser(req.user) });
});

module.exports = router;

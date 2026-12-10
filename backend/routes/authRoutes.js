const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("node:crypto");
const rateLimit = require("express-rate-limit");
const User = require("../models/User");
const { requireAuth } = require("../middleware/authMiddleware");

const router = express.Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: "draft-7", legacyHeaders: false });
const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: process.env.NODE_ENV === "production" ? 5 : 20,
    standardHeaders: "draft-7",
    legacyHeaders: false
});

function emailValid(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validDemoCode(providedCode) {
    const expectedCode = process.env.DEMO_REGISTRATION_CODE;
    if (!expectedCode) return process.env.NODE_ENV !== "production";
    const providedHash = crypto.createHash("sha256").update(String(providedCode || "")).digest();
    const expectedHash = crypto.createHash("sha256").update(expectedCode).digest();
    return crypto.timingSafeEqual(providedHash, expectedHash);
}

function issueToken(res, user) {
    const token = jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });
    res.cookie("findiq_token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000
    });
}

router.post("/register", registerLimiter, async (req, res) => {
    try {
        if (!validDemoCode(req.body?.demoCode)) {
            return res.status(403).json({ success: false, message: "A valid demo registration access code is required." });
        }
        const name = String(req.body?.name || "").trim();
        const email = String(req.body?.email || "").trim().toLowerCase();
        const password = String(req.body?.password || "");
        if (name.length < 2) return res.status(400).json({ success: false, message: "Enter your full name." });
        if (!emailValid(email)) return res.status(400).json({ success: false, message: "Enter a valid email address." });
        if (password.length < 8) return res.status(400).json({ success: false, message: "Password must be at least 8 characters." });
        if (await User.exists({ email })) return res.status(409).json({ success: false, message: "An account already exists for this email." });
        const passwordHash = await bcrypt.hash(password, 12);
        const user = await User.create({ name, email, passwordHash, role: "user" });
        issueToken(res, user);
        res.status(201).json({ success: true, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
    } catch (error) {
        res.status(500).json({ success: false, message: "Unable to create account." });
    }
});

router.post("/login", loginLimiter, async (req, res) => {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        return res.status(401).json({ success: false, message: "Invalid email or password." });
    }
    issueToken(res, user);
    res.json({ success: true, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
});

router.post("/logout", requireAuth, (req, res) => {
    res.clearCookie("findiq_token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax"
    });
    res.json({ success: true, message: "Logged out." });
});

router.get("/me", requireAuth, (req, res) => {
    res.json({ success: true, user: { id: req.user._id, name: req.user.name, email: req.user.email, role: req.user.role } });
});

module.exports = router;

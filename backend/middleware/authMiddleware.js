const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { getAllowedOrigins } = require("../config/origins");

function getToken(req) {
    return req.cookies?.findiq_token || req.headers.authorization?.replace(/^Bearer\s+/i, "");
}

async function requireAuth(req, res, next) {
    try {
        const token = getToken(req);
        if (!token) return res.status(401).json({ success: false, message: "Authentication required." });
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(payload.sub);
        if (!user) return res.status(401).json({ success: false, message: "Account is unavailable." });
        req.user = user;
        next();
    } catch {
        return res.status(401).json({ success: false, message: "Invalid or expired session." });
    }
}

function requireAdmin(req, res, next) {
    if (req.user?.role !== "admin") {
        return res.status(403).json({ success: false, message: "Administrator access required." });
    }
    next();
}

async function optionalAuth(req, res, next) {
    try {
        const token = getToken(req);
        if (token) {
            const payload = jwt.verify(token, process.env.JWT_SECRET);
            req.user = await User.findById(payload.sub);
        }
    } catch {}
    next();
}

function requireOrigin(req, res, next) {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
        const origin = req.get("origin");
        if (!origin || !getAllowedOrigins().has(origin)) {
            return res.status(403).json({ success: false, message: "Invalid request origin." });
        }
    }
    next();
}

module.exports = { requireAuth, requireAdmin, requireOrigin, optionalAuth };

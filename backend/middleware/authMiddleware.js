const User = require("../models/User");
const firebaseAuth = require("../config/firebaseAdmin");
const { getAllowedOrigins } = require("../config/origins");

async function verifyFirebaseToken(req, res) {
    const authorization = req.get("authorization") || "";
    const match = authorization.match(/^Bearer\s+(\S+)$/i);
    if (!match) {
        res.status(401).json({ success: false, code: "AUTH_REQUIRED", message: "Authentication required." });
        return null;
    }

    try {
        const decoded = await firebaseAuth.verifyIdToken(match[1]);
        if (decoded.email_verified !== true) {
            res.status(403).json({ success: false, code: "EMAIL_VERIFICATION_REQUIRED", message: "Verify your email address before continuing." });
            return null;
        }
        return decoded;
    } catch (error) {
        if (String(error.code || "").startsWith("auth/")) {
            res.status(401).json({ success: false, code: "INVALID_TOKEN", message: "The Firebase session is invalid or expired." });
            return null;
        }
        throw error;
    }
}

async function requireFirebaseAuth(req, res, next) {
    try {
        const decoded = await verifyFirebaseToken(req, res);
        if (!decoded) return;
        req.firebaseUser = decoded;
        return next();
    } catch (error) {
        return next(error);
    }
}

async function requireAuth(req, res, next) {
    try {
        const decoded = await verifyFirebaseToken(req, res);
        if (!decoded) return;
        const user = await User.findOne({ firebaseUid: decoded.uid });
        if (!user) {
            return res.status(403).json({
                success: false,
                code: "FINDIQ_PROFILE_REQUIRED",
                message: "Your FindIQ profile must be provisioned before access is granted."
            });
        }
        req.firebaseUser = decoded;
        req.user = user;
        return next();
    } catch (error) {
        return next(error);
    }
}

function requireAdmin(req, res, next) {
    if (req.user?.role !== "admin") {
        return res.status(403).json({ success: false, message: "Administrator access required." });
    }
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

module.exports = { requireAuth, requireFirebaseAuth, requireAdmin, requireOrigin };

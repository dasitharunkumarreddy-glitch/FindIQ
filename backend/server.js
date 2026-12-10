const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");

require("dotenv").config({ path: path.resolve(__dirname, ".env") });

const isProduction = process.env.NODE_ENV === "production";
if (
    isProduction
    && (
        !process.env.JWT_SECRET
        || process.env.JWT_SECRET.trim().length < 32
        || /replace-with|change-me|placeholder|example/i.test(process.env.JWT_SECRET)
    )
) {
    throw new Error("JWT_SECRET must be a stable secret of at least 32 characters in production.");
}
if (!process.env.JWT_SECRET) process.env.JWT_SECRET = crypto.randomBytes(48).toString("hex");
if (isProduction && (!process.env.DEMO_REGISTRATION_CODE || process.env.DEMO_REGISTRATION_CODE.length < 12)) {
    throw new Error("DEMO_REGISTRATION_CODE must be at least 12 characters in production.");
}
const imageStorageProvider = process.env.IMAGE_STORAGE_PROVIDER || (isProduction ? "mongodb" : "local");
if (!["local", "mongodb"].includes(imageStorageProvider)) {
    throw new Error("IMAGE_STORAGE_PROVIDER must be 'local' or 'mongodb'.");
}
if (isProduction && imageStorageProvider !== "mongodb") {
    throw new Error("Production requires IMAGE_STORAGE_PROVIDER=mongodb for persistent images.");
}

const connectDB = require("./config/db");
const itemRoutes = require("./routes/itemRoutes");
const authRoutes = require("./routes/authRoutes");
const matchRoutes = require("./routes/matchRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const verificationRoutes = require("./routes/verificationRoutes");
const recoveryRoutes = require("./routes/recoveryRoutes");
const AgentJob = require("./models/AgentJob");
const AgentActivity = require("./models/AgentActivity");
const Match = require("./models/Match");
const Verification = require("./models/Verification");
const { requireAuth, requireAdmin, requireOrigin } = require("./middleware/authMiddleware");
const { startAgentWorker } = require("./agents/orchestrator");
const { checkGeminiAvailability } = require("./services/aiService");
const { getAllowedOrigins } = require("./config/origins");

const app = express();
const allowedOrigins = getAllowedOrigins();
const frontendDist = path.resolve(__dirname, "..", "frontend", "dist");
const frontendIndex = path.join(frontendDist, "index.html");

if (isProduction && !fs.existsSync(frontendIndex)) {
    throw new Error("The frontend build is missing. Run the root build command before starting production.");
}

// Middleware
app.set("trust proxy", isProduction ? 1 : false);
app.use(cors({
    origin: (origin, callback) => callback(null, origin && allowedOrigins.has(origin) ? origin : false),
    credentials: true
}));

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(requireOrigin);
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/verification", verificationRoutes);
app.use("/api/recovery", recoveryRoutes);

app.get("/api/items/mine", requireAuth, async (req, res) => {
    const Item = require("./models/Item");
    const items = await Item.find({ reportedBy: req.user._id }).sort({ createdAt: -1 });
    res.json({ success: true, items });
});

app.get("/api/admin/stats", requireAuth, requireAdmin, async (req, res) => {
    const Item = require("./models/Item");
    const [
        totalReports,
        openLost,
        openFound,
        potentialMatches,
        pendingClaims,
        recovered,
        failedJobs
    ] = await Promise.all([
        Item.countDocuments(),
        Item.countDocuments({ reportType: "lost", status: { $nin: ["recovered"] } }),
        Item.countDocuments({ reportType: "found", status: { $nin: ["recovered"] } }),
        Match.countDocuments({ status: { $in: ["potential", "verification_pending", "under_review"] } }),
        Verification.countDocuments({ status: { $in: ["pending", "submitted", "manual_review"] } }),
        Item.countDocuments({ status: "recovered" }),
        AgentJob.countDocuments({ status: "failed" })
    ]);
    res.json({ success: true, stats: { totalReports, openLost, openFound, potentialMatches, pendingClaims, recovered, failedJobs } });
});

const aiStatusLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: isProduction ? 10 : 100,
    standardHeaders: "draft-7",
    legacyHeaders: false
});
const retryLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: isProduction ? 5 : 50,
    standardHeaders: "draft-7",
    legacyHeaders: false
});

app.get("/api/ai/status", requireAuth, aiStatusLimiter, async (req, res) => {
    const status = await checkGeminiAvailability();
    res.json({
        success: true,
        ...status,
        visionModel: process.env.GEMINI_VISION_MODEL || "gemini-3.5-flash-lite"
    });
});

app.get("/api/admin/activity", requireAuth, requireAdmin, async (req, res) => {
    const activity = await AgentActivity.find().sort({ createdAt: -1 }).limit(100);
    res.json({ success: true, activity });
});

app.post("/api/admin/jobs/:itemId/retry", requireAuth, requireAdmin, retryLimiter, async (req, res) => {
    const result = await AgentJob.updateOne(
        { itemId: req.params.itemId, type: "analyze_and_match", status: "failed" },
        { $set: { status: "pending", error: "", attempts: 0 }, $unset: { completedAt: 1, claimedAt: 1, startedAt: 1 } }
    );
    if (!result.matchedCount) {
        const job = await AgentJob.findOne({ itemId: req.params.itemId, type: "analyze_and_match" }).select("status");
        if (!job) return res.status(404).json({ success: false, message: "Analysis job not found." });
        return res.status(409).json({ success: false, message: "Only failed analysis jobs can be retried." });
    }
    res.json({ success: true, message: "Analysis job queued." });
});
app.use("/api/items", itemRoutes);

// Backend health check
app.get("/api/health", (req, res) => {
    if (mongoose.connection.readyState !== 1) {
        return res.status(503).json({ success: false, message: "MongoDB is not connected." });
    }
    res.json({
        success: true,
        message: "FindIQ API is working",
        database: "connected"
    });
});

// Database connection test
app.get("/api/db-test", async (req, res) => {
    try {
        await mongoose.connection.db.command({ ping: 1 });

        res.json({
            success: true,
            message: "MongoDB Atlas connected successfully",
            database: mongoose.connection.name
        });

    } catch (error) {
        res.status(503).json({
            success: false,
            message: "Database connection failed"
        });
    }
});

app.use("/api", (req, res) => {
    res.status(404).json({ success: false, message: "API route not found." });
});

if (isProduction) {
    app.use(express.static(frontendDist, { index: false, maxAge: "1h" }));
    app.get("/{*path}", (req, res, next) => {
        if (req.path === "/api" || req.path.startsWith("/api/")) return next();
        res.sendFile(frontendIndex, (error) => {
            if (error) next(error);
        });
    });
} else {
    app.get("/", (req, res) => {
        res.send("FindIQ Backend is running!");
    });
}

app.use((req, res) => {
    res.status(404).json({ success: false, message: "Route not found." });
});

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = Number(error.status || error.statusCode) || 500;
    if (status >= 500) console.error(error.message);
    res.status(status).json({
        success: false,
        message: status >= 500 ? "Internal server error." : error.message
    });
});

const PORT = process.env.PORT || 5000;

// Connect database before starting server
const startServer = async () => {
    await connectDB();

    app.listen(PORT, "0.0.0.0", () => {
        console.log(`Server running on port ${PORT}`);
        startAgentWorker();
    });
};

startServer().catch((error) => {
    console.error("Server startup failed:", error.message);
    process.exit(1);
});

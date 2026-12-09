const dns = require("node:dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const crypto = require("node:crypto");
const cookieParser = require("cookie-parser");
require("dotenv").config();

if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = crypto.randomBytes(48).toString("hex");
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
const { requireAuth, requireAdmin } = require("./middleware/authMiddleware");
const { startAgentWorker } = require("./agents/orchestrator");
const { checkGeminiAvailability } = require("./services/aiService");
const { requireOrigin } = require("./middleware/authMiddleware");

const app = express();

// Middleware
app.use(cors({
    origin: "http://localhost:5173",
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

app.get("/api/ai/status", requireAuth, async (req, res) => {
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

app.post("/api/admin/jobs/:itemId/retry", requireAuth, requireAdmin, async (req, res) => {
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

// Home route
app.get("/", (req, res) => {
    res.send("FindIQ Backend is running!");
});

// Backend health check
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "FindIQ API is working"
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

const PORT = process.env.PORT || 5000;

// Connect database before starting server
const startServer = async () => {
    await connectDB();

    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
        startAgentWorker();
    });
};

startServer();

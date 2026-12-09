const mongoose = require("mongoose");

const agentJobSchema = new mongoose.Schema({
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: "Item", required: true },
    type: { type: String, default: "analyze_and_match" },
    status: { type: String, enum: ["pending", "processing", "completed", "failed"], default: "pending" },
    claimedAt: Date,
    startedAt: Date,
    completedAt: Date,
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    error: { type: String, default: "" }
}, { timestamps: true });

agentJobSchema.index({ itemId: 1, type: 1 }, { unique: true });
agentJobSchema.index({ status: 1, createdAt: 1 });

module.exports = mongoose.model("AgentJob", agentJobSchema);

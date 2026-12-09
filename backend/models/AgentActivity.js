const mongoose = require("mongoose");

const agentActivitySchema = new mongoose.Schema({
    itemId: { type: mongoose.Schema.Types.ObjectId, ref: "Item" },
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: "Match" },
    jobId: { type: mongoose.Schema.Types.ObjectId, ref: "AgentJob" },
    agentName: { type: String, required: true },
    operation: { type: String, required: true },
    status: { type: String, enum: ["pending", "running", "completed", "failed"], required: true },
    summary: { type: String, default: "" },
    startedAt: Date,
    completedAt: Date
}, { timestamps: true });

module.exports = mongoose.model("AgentActivity", agentActivitySchema);

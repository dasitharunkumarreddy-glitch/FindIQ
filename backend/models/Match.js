const mongoose = require("mongoose");

const matchSchema = new mongoose.Schema({
    lostItemId: { type: mongoose.Schema.Types.ObjectId, ref: "Item", required: true },
    foundItemId: { type: mongoose.Schema.Types.ObjectId, ref: "Item", required: true },
    lostReporterId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    foundReporterId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    overallScore: { type: Number, required: true, min: 0, max: 100 },
    scoreBreakdown: { visual: Number, text: Number, attributes: Number, location: Number, time: Number },
    evidenceSummary: { type: String, default: "" },
    evidenceCoverage: { type: Number, default: 0 },
    matchingMode: { type: String, enum: ["ai_multimodal", "ai_text", "structured_fallback"], required: true },
    status: { type: String, enum: ["potential", "verification_pending", "under_review", "approved", "rejected", "recovered"], default: "potential" }
}, { timestamps: true });

matchSchema.index({ lostItemId: 1, foundItemId: 1 }, { unique: true });

module.exports = mongoose.model("Match", matchSchema);

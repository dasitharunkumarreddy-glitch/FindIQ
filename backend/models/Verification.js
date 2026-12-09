const mongoose = require("mongoose");

const verificationSchema = new mongoose.Schema({
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: "Match", required: true },
    claimantId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reviewerId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    questions: [{ question: String, source: String }],
    submittedAnswers: [{ question: String, answer: String }],
    internalEvaluation: { score: Number, summary: String, reviewRequired: Boolean },
    attemptCount: { type: Number, default: 0 },
    status: { type: String, enum: ["pending", "submitted", "approved", "rejected", "manual_review"], default: "pending" }
}, { timestamps: true });

module.exports = mongoose.model("Verification", verificationSchema);

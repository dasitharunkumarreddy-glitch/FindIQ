const mongoose = require("mongoose");

const recoverySchema = new mongoose.Schema({
    matchId: { type: mongoose.Schema.Types.ObjectId, ref: "Match", required: true, unique: true },
    claimantId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    authorizedFinderId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    collectionPoint: { type: String, default: "Campus Security / Designated Lost & Found Desk" },
    codeHash: { type: String, select: false },
    codeAttempts: { type: Number, default: 0 },
    expiresAt: Date,
    status: { type: String, enum: ["pending", "approved", "ready_for_collection", "recovered", "cancelled"], default: "pending" }
}, { timestamps: true });

module.exports = mongoose.model("Recovery", recoverySchema);

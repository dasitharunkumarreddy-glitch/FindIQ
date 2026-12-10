
const mongoose = require("mongoose");

const itemSchema = new mongoose.Schema({
    reportedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },
    privateDistinguishingDetails: {
        type: String,
        trim: true,
        maxlength: 1000,
        default: ""
    },
    imageEmbedding: {
        type: [Number],
        select: false,
        default: undefined
    },
    textEmbedding: {
        type: [Number],
        select: false,
        default: undefined
    },
    clipTextEmbedding: {
        type: [Number],
        select: false,
        default: undefined
    },
    inferredCategory: { type: String, default: "" },
    inferredObjectType: { type: String, default: "" },
    dominantColors: { type: [String], default: [] },
    modelIdentifier: { type: String, default: "" },
    modelVersion: { type: String, default: "" },
    embeddingModel: { type: String, default: "" },
    analysisStatus: {
        type: String,
        enum: ["not_started", "pending", "processing", "completed", "failed", "fallback"],
        default: "not_started"
    },
    analyzedAt: Date,
    imageAnalysis: {
        type: mongoose.Schema.Types.Mixed,
        select: false,
        default: undefined
    },
    cloudAiConsent: {
        type: Boolean,
        default: false
    },

    reportType: {
        type: String,
        enum: ["lost", "found"],
        required: true
    },

    itemName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },

    category: {
        type: String,
        required: true,
        enum: [
            "Electronics",
            "ID Cards",
            "Wallets",
            "Books",
            "Accessories",
            "Keys",
            "Bags",
            "Clothing",
            "Other"
        ]
    },

    description: {
        type: String,
        required: true,
        trim: true,
        maxlength: 1000
    },

    color: {
        type: String,
        trim: true,
        default: ""
    },

    brand: {
        type: String,
        trim: true,
        default: ""
    },

    location: {
        type: String,
        required: true,
        trim: true
    },

    eventDate: {
        type: Date,
        required: true
    },

    imageUrl: {
        type: String,
        default: ""
    },
    imageKey: {
        type: String,
        default: "",
        select: false
    },
    imageMimeType: {
        type: String,
        default: ""
    },
    imageSize: {
        type: Number,
        default: 0
    },
    imageWidth: {
        type: Number,
        default: 0
    },
    imageHeight: {
        type: Number,
        default: 0
    },
    imageStorageProvider: {
        type: String,
        enum: ["local", "mongodb", ""],
        default: ""
    },
    imageVisibility: {
        type: String,
        enum: ["private", "public"],
        default: "private",
        select: false
    },
    hasImage: {
        type: Boolean,
        default: false
    },
    imageAnalysisStatus: {
        type: String,
        enum: ["not_uploaded", "pending", "processing", "completed", "failed"],
        default: "not_uploaded"
    },

    status: {
        type: String,
        enum: ["open", "matched", "recovered"],
        default: "open"
    }

}, {
    timestamps: true
});

module.exports = mongoose.model("Item", itemSchema);

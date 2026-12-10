const express = require("express");
const mongoose = require("mongoose");
const Item = require("../models/Item");
const { singleImageUpload, handleUploadError } = require("../middleware/uploadMiddleware");
const { processImage } = require("../services/imageService");
const { storeProcessedImage, retrieveImage, deleteImage, getImageStorageProvider } = require("../services/storageService");
const AgentJob = require("../models/AgentJob");
const { requireAuth } = require("../middleware/authMiddleware");
const rateLimit = require("express-rate-limit");

const router = express.Router();
const reportLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: process.env.NODE_ENV === "production" ? 5 : 100,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { success: false, message: "Report submission limit reached. Try again later." }
});

const forbiddenFields = new Set([
    "imageUrl", "imageKey", "imageMimeType", "imageSize", "imageWidth", "imageHeight",
    "imageStorageProvider", "imageAnalysisStatus", "analysisStatus", "imageEmbedding",
    "textEmbedding", "clipTextEmbedding", "imageAnalysis", "hasImage", "status", "reportedBy"
]);

function safeItem(item) {
    const source = item.toObject ? item.toObject() : item;
    const visible = Boolean(source.hasImage && source.reportType === "lost" && source.imageVisibility === "public");
    return {
        _id: source._id,
        reportType: source.reportType,
        itemName: source.itemName,
        category: source.category,
        description: source.description,
        color: source.color,
        brand: source.brand,
        location: source.location,
        eventDate: source.eventDate,
        status: source.status,
        createdAt: source.createdAt,
        updatedAt: source.updatedAt,
        hasImage: Boolean(source.hasImage),
        imageUrl: visible ? `/api/items/${source._id}/image` : "",
        imageAnalysisStatus: source.imageAnalysisStatus || (source.hasImage ? "pending" : "not_uploaded"),
        analysisStatus: source.analysisStatus || "not_started"
    };
}

router.post("/", requireAuth, reportLimiter, singleImageUpload, handleUploadError, async (req, res) => {
    let storedKey = "";
    let storedProvider = "";
    try {
        const body = req.body || {};
        for (const field of forbiddenFields) {
            if (Object.prototype.hasOwnProperty.call(body, field)) {
                return res.status(400).json({ success: false, message: `The ${field} field cannot be set by clients.` });
            }
        }

        const {
            reportType,
            itemName,
            category,
            description,
            color = "",
            brand = "",
            location,
            eventDate,
            imageVisibility,
            privateDistinguishingDetails = "",
            cloudAiConsent
        } = body;

        if (cloudAiConsent !== "true" && cloudAiConsent !== "false" && typeof cloudAiConsent !== "boolean") {
            return res.status(400).json({ success: false, message: "Choose whether to allow cloud AI processing." });
        }
        if (imageVisibility !== undefined && !["private", "public"].includes(imageVisibility)) {
            return res.status(400).json({ success: false, message: "Invalid image visibility." });
        }

        const draft = new Item({
            reportType,
            itemName,
            category,
            description,
            color,
            brand,
            location,
            eventDate,
            imageVisibility: reportType === "lost" && imageVisibility === "public" ? "public" : "private",
            reportedBy: req.user?._id,
            privateDistinguishingDetails: reportType === "found" ? privateDistinguishingDetails : "",
            cloudAiConsent: cloudAiConsent === true || cloudAiConsent === "true"
        });
        const validationError = draft.validateSync();
        if (validationError) {
            const message = Object.values(validationError.errors)[0]?.message || "Invalid report data.";
            return res.status(400).json({ success: false, message });
        }

        if (req.file) {
            const processed = await processImage(req.file.buffer);
            storedProvider = getImageStorageProvider();
            storedKey = await storeProcessedImage(processed.buffer, storedProvider);
            draft.imageKey = storedKey;
            draft.imageUrl = "";
            draft.imageMimeType = processed.mimeType;
            draft.imageSize = processed.size;
            draft.imageWidth = processed.width;
            draft.imageHeight = processed.height;
            draft.imageStorageProvider = storedProvider;
            draft.hasImage = true;
            draft.imageAnalysisStatus = "pending";
        } else {
            draft.hasImage = false;
            draft.imageAnalysisStatus = "not_uploaded";
        }

        const item = await draft.save();
        await AgentJob.updateOne(
            { itemId: item._id, type: "analyze_and_match" },
            { $setOnInsert: { status: "pending", attempts: 0, maxAttempts: 3 } },
            { upsert: true }
        ).catch(() => {});
        res.status(201).json({
            success: true,
            message: "Item reported successfully",
            item: safeItem(item)
        });
    } catch (error) {
        if (storedKey) await deleteImage(storedKey, storedProvider).catch(() => {});
        if (error.name === "ValidationError") {
            return res.status(400).json({ success: false, message: error.message });
        }
        if (error.status) {
            return res.status(error.status).json({ success: false, message: error.message });
        }
        console.error(error.message);
        res.status(500).json({ success: false, message: "Failed to report item" });
    }
});

router.get("/:id/image", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(404).json({ success: false, message: "Image not found." });
        }
        const item = await Item.findById(req.params.id).select("+imageKey +imageVisibility");
        if (!item || !item.hasImage || !item.imageKey || item.reportType !== "lost" || item.imageVisibility !== "public") {
            return res.status(404).json({ success: false, message: "Image is not publicly visible." });
        }
        const buffer = await retrieveImage(item.imageKey, item.imageStorageProvider || undefined);
        res.set({
            "Content-Type": "image/webp",
            "Content-Length": buffer.length,
            "Cache-Control": "private, max-age=300",
            "X-Content-Type-Options": "nosniff"
        });
        res.send(buffer);
    } catch (error) {
        if (error.code === "ENOENT") {
            return res.status(404).json({ success: false, message: "Image unavailable." });
        }
        res.status(500).json({ success: false, message: "Failed to retrieve image." });
    }
});

router.get("/:id/private-image", requireAuth, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(404).json({ success: false, message: "Image not found." });
        }
        const item = await Item.findById(req.params.id).select("+imageKey +imageVisibility");
        const isOwner = item?.reportedBy?.toString() === req.user._id.toString();
        if (
            !item
            || !item.hasImage
            || !item.imageKey
            || item.imageVisibility !== "private"
            || (!isOwner && req.user.role !== "admin")
        ) {
            return res.status(404).json({ success: false, message: "Image is not available to this account." });
        }
        const buffer = await retrieveImage(item.imageKey, item.imageStorageProvider || undefined);
        res.set({
            "Content-Type": "image/webp",
            "Content-Length": buffer.length,
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff"
        });
        return res.send(buffer);
    } catch (error) {
        if (error.code === "ENOENT") {
            return res.status(404).json({ success: false, message: "Image unavailable." });
        }
        return res.status(500).json({ success: false, message: "Failed to retrieve image." });
    }
});

router.get("/", async (req, res) => {
    try {
        const { reportType } = req.query;
        const filter = {};
        if (reportType !== undefined) {
            if (!["lost", "found"].includes(reportType)) {
                return res.status(400).json({ success: false, message: "Invalid report type" });
            }
            filter.reportType = reportType;
        }
        const items = await Item.find(filter).select("+imageVisibility").sort({ createdAt: -1 });
        res.json({
            success: true,
            count: items.length,
            items: items.map(safeItem)
        });
    } catch (error) {
        res.status(500).json({ success: false, message: "Failed to retrieve items" });
    }
});

module.exports = router;
module.exports.safeItem = safeItem;

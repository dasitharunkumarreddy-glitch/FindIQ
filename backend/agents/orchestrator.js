const Item = require("../models/Item");
const AgentJob = require("../models/AgentJob");
const AgentActivity = require("../models/AgentActivity");
const Match = require("../models/Match");
const Notification = require("../models/Notification");
const { analyzeItem, EMBEDDING_MODEL, EMBEDDING_DIMENSIONS } = require("../services/aiService");
const { scorePair } = require("../services/matchingService");
const { retrieveImage } = require("../services/storageService");

async function log(job, itemId, agentName, operation, status, summary = "") {
    await AgentActivity.create({
        jobId: job?._id,
        itemId,
        agentName,
        operation,
        status,
        summary,
        startedAt: status === "running" ? new Date() : undefined,
        completedAt: ["completed", "failed"].includes(status) ? new Date() : undefined
    });
}

async function processJob(job) {
    const claimed = job;

    const item = await Item.findById(claimed.itemId)
        .select("+textEmbedding +imageEmbedding +clipTextEmbedding +imageAnalysis");
    if (!item || item.status === "recovered") {
        claimed.status = "completed";
        claimed.completedAt = new Date();
        await claimed.save();
        return;
    }

    await log(claimed, item._id, "Image Intelligence Agent", "Analyze report image and text", "running");
    await Item.findByIdAndUpdate(item._id, {
        analysisStatus: item.cloudAiConsent ? "processing" : "fallback",
        imageAnalysisStatus: item.hasImage ? "processing" : "not_uploaded"
    });
    const hasCachedAnalysis = item.analysisStatus === "completed"
        && item.embeddingModel === EMBEDDING_MODEL
        && item.textEmbedding?.length === EMBEDDING_DIMENSIONS
        && (!item.imageEmbedding?.length || item.imageEmbedding.length === EMBEDDING_DIMENSIONS);
    let aiData = hasCachedAnalysis ? {
        textEmbedding: item.textEmbedding,
        clipTextEmbedding: item.clipTextEmbedding,
        imageEmbedding: item.imageEmbedding,
        visualAnalysis: item.imageAnalysis,
        inferredCategory: item.inferredCategory,
        inferredObjectType: item.inferredObjectType,
        dominantColors: item.dominantColors,
        modelIdentifier: item.modelIdentifier,
        embeddingModel: item.embeddingModel,
        embeddingDimensions: EMBEDDING_DIMENSIONS
    } : null;
    let aiError = null;
    try {
        if (!hasCachedAnalysis) {
            let imageBuffer = null;
            if (item.hasImage && item.cloudAiConsent && item.category !== "ID Cards") {
                const stored = await Item.findById(item._id).select("+imageKey");
                if (stored?.imageKey) imageBuffer = await retrieveImage(stored.imageKey, stored.imageStorageProvider || undefined);
            }
            aiData = await analyzeItem(item, imageBuffer);
        }
    } catch (error) {
        aiError = error;
    }

    const updates = {
        analysisStatus: aiData ? "completed" : (aiError ? "failed" : "fallback"),
        imageAnalysisStatus: item.hasImage ? (aiData?.imageEmbedding ? "completed" : (aiError ? "failed" : "pending")) : "not_uploaded"
    };
    if (aiData?.imageEmbedding) updates.imageEmbedding = aiData.imageEmbedding;
    if (aiData?.textEmbedding) updates.textEmbedding = aiData.textEmbedding;
    if (aiData?.clipTextEmbedding) updates.clipTextEmbedding = aiData.clipTextEmbedding;
    if (aiData?.inferredCategory) updates.inferredCategory = aiData.inferredCategory;
    if (aiData?.inferredObjectType) updates.inferredObjectType = aiData.inferredObjectType;
    if (aiData?.dominantColors) updates.dominantColors = aiData.dominantColors;
    if (aiData?.visualAnalysis) updates.imageAnalysis = aiData.visualAnalysis;
    if (aiData?.modelIdentifier) updates.modelIdentifier = aiData.modelIdentifier;
    if (!aiData?.modelIdentifier && aiData?.embeddingModel) updates.modelIdentifier = aiData.embeddingModel;
    if (aiData?.embeddingModel) updates.embeddingModel = aiData.embeddingModel;
    if (aiData?.modelVersion) updates.modelVersion = aiData.modelVersion;
    if (!hasCachedAnalysis) updates.analyzedAt = new Date();
    await Item.findByIdAndUpdate(item._id, updates);
    await log(claimed, item._id, "Image Intelligence Agent", "Analyze report image and text",
        "completed",
        aiData
            ? (hasCachedAnalysis ? "Reused cached Gemini embeddings and visual analysis." : "Gemini produced real embeddings and visual attributes.")
            : (aiError ? "Gemini unavailable; structured fallback matching is active." : "Cloud processing was not opted into; structured fallback matching is active."));

    const refreshed = await Item.findById(item._id).select("+textEmbedding +imageEmbedding +clipTextEmbedding");
    await log(claimed, item._id, "Matching Agent", "Retrieve and rank opposite reports", "running");
    const oppositeType = refreshed.reportType === "lost" ? "found" : "lost";
    const candidates = await Item.find({
        reportType: oppositeType,
        status: { $nin: ["recovered", "matched"] },
        _id: { $ne: refreshed._id }
    }).select("+textEmbedding +imageEmbedding +clipTextEmbedding");

    let created = 0;
    for (const candidate of candidates) {
        const lost = refreshed.reportType === "lost" ? refreshed : candidate;
        const found = refreshed.reportType === "found" ? refreshed : candidate;
        if (lost.status === "recovered" || found.status === "recovered") continue;
        if (lost.eventDate && found.eventDate) {
            const hours = (new Date(found.eventDate) - new Date(lost.eventDate)) / 3600000;
            if (hours < -24) continue;
        }
        const result = scorePair(lost, found);
        if (!result.eligible) continue;
        if (result.overallScore < Number(process.env.MATCH_THRESHOLD || 65)) continue;
        try {
            const match = await Match.findOneAndUpdate(
                { lostItemId: lost._id, foundItemId: found._id },
                {
                    $set: {
                        lostReporterId: lost.reportedBy,
                        foundReporterId: found.reportedBy,
                        overallScore: result.overallScore,
                        scoreBreakdown: result.scoreBreakdown,
                        evidenceSummary: result.evidenceSummary,
                        evidenceCoverage: result.evidenceCoverage,
                        matchingMode: result.hasVisualEvidence ? "ai_multimodal" : (result.hasSemanticEmbedding ? "ai_text" : "structured_fallback")
                    },
                    $setOnInsert: { status: "potential" }
                },
                { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
            );
            created += 1;
            await log(claimed, lost._id, "Reasoning Agent", "Evaluate supporting evidence", "completed",
                `Candidate scored ${result.overallScore}; ${result.evidenceSummary}`);

            for (const reporterId of [lost.reportedBy, found.reportedBy].filter(Boolean)) {
                await Notification.updateOne(
                    { userId: reporterId, relatedMatchId: match._id, type: "potential_match" },
                    { $setOnInsert: {
                        title: "Potential FindIQ match",
                        message: `A potential match was identified with a similarity score of ${result.overallScore}.`,
                        isRead: false
                    } },
                    { upsert: true }
                );
            }
        } catch (error) {
            if (error.code !== 11000) throw error;
        }
    }
    await log(claimed, item._id, "Matching Agent", "Retrieve and rank opposite reports", "completed",
        `${created} potential match(es) created or updated.`);

    claimed.status = aiError && claimed.attempts < claimed.maxAttempts ? "pending" : (aiError ? "failed" : "completed");
    claimed.completedAt = claimed.status === "completed" ? new Date() : undefined;
    claimed.error = aiError?.message || "";
    await claimed.save();
}

async function runWorkerOnce() {
    const staleFilter = { status: "processing", claimedAt: { $lt: new Date(Date.now() - 2 * 60 * 1000) } };
    const staleJobs = await AgentJob.find(staleFilter).select("_id");
    if (staleJobs.length) {
        const staleIds = staleJobs.map((job) => job._id);
        await AgentActivity.updateMany(
            { jobId: { $in: staleIds }, status: "running" },
            { $set: { status: "failed", summary: "Worker restarted during this step; the job will be retried.", completedAt: new Date() } }
        );
    }
    await AgentJob.updateMany(
        staleFilter,
        { $set: { status: "pending", error: "Recovered stale processing job after restart." } }
    );
    const job = await AgentJob.findOneAndUpdate(
        { status: "pending", attempts: { $lt: 3 } },
        { $set: { status: "processing", claimedAt: new Date(), startedAt: new Date() }, $inc: { attempts: 1 } },
        { sort: { createdAt: 1 }, returnDocument: "after" }
    );
    if (!job) return;
    try {
        await processJob(job);
    } catch (error) {
        await log(job, job.itemId, "Workflow Orchestrator", "Process report analysis and matching", "failed", error.message || "Agent workflow failed.").catch(() => {});
        job.status = job.attempts >= job.maxAttempts ? "failed" : "pending";
        job.error = error.message || "Agent workflow failed.";
        await job.save();
    }
}

function startAgentWorker() {
    runWorkerOnce().catch(() => {});
    setInterval(() => runWorkerOnce().catch(() => {}), 5000);
}

module.exports = { startAgentWorker, runWorkerOnce };

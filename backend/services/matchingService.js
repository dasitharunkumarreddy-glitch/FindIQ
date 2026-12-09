const stopWords = new Set(["the", "a", "an", "and", "at", "with", "for", "from", "on", "of", "in", "near", "item"]);

function tokens(value) {
    return new Set(String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter((word) => word.length > 1 && !stopWords.has(word)));
}

function cosine(a = [], b = []) {
    if (!a.length || !b.length || a.length !== b.length) return null;
    let dot = 0;
    let left = 0;
    let right = 0;
    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        left += a[i] * a[i];
        right += b[i] * b[i];
    }
    if (!left || !right) return null;
    return Math.max(0, Math.min(1, (dot / Math.sqrt(left * right) + 1) / 2));
}

function compatibleEmbeddings(a, b) {
    return a?.embeddingModel && a.embeddingModel === b?.embeddingModel;
}

function textSimilarity(a, b) {
    const vectorSimilarity = compatibleEmbeddings(a, b) ? cosine(a.textEmbedding, b.textEmbedding) : null;
    if (vectorSimilarity !== null) return vectorSimilarity;
    const left = tokens([a.itemName, a.description, a.category, a.brand, a.color].filter(Boolean).join(" "));
    const right = tokens([b.itemName, b.description, b.category, b.brand, b.color].filter(Boolean).join(" "));
    if (!left.size || !right.size) return 0;
    const overlap = [...left].filter((word) => right.has(word)).length;
    return overlap / Math.sqrt(left.size * right.size);
}

function normalizeLocation(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\b(ground|first|second|floor|building|block)\b/g, "").replace(/\s+/g, " ").trim();
}

function locationSimilarity(a, b) {
    const left = normalizeLocation(a.location);
    const right = normalizeLocation(b.location);
    if (!left || !right) return null;
    if (left === right) return 1;
    if (left.includes(right) || right.includes(left)) return 0.75;
    const leftSet = new Set(left.split(" "));
    const rightSet = new Set(right.split(" "));
    const overlap = [...leftSet].filter((word) => rightSet.has(word)).length;
    return overlap ? Math.min(0.55, overlap / Math.max(leftSet.size, rightSet.size)) : 0;
}

function categoryAttributes(a, b) {
    const scores = [];
    if (a.category && b.category) scores.push(a.category.toLowerCase() === b.category.toLowerCase() ? 1 : 0.25);
    if (a.brand && b.brand) scores.push(a.brand.toLowerCase() === b.brand.toLowerCase() ? 1 : 0);
    if (a.color && b.color) scores.push(a.color.toLowerCase() === b.color.toLowerCase() ? 1 : 0.25);
    return scores.length ? scores.reduce((sum, value) => sum + value, 0) / scores.length : null;
}

function categoriesConflict(a, b) {
    if (!a.category || !b.category || a.category === "Other" || b.category === "Other") return false;
    const compatible = {
        Electronics: new Set(["Electronics", "Accessories"]),
        "ID Cards": new Set(["ID Cards"]),
        Wallets: new Set(["Wallets", "Accessories"]),
        Books: new Set(["Books"]),
        Accessories: new Set(["Electronics", "Wallets", "Accessories", "Keys", "Bags", "Clothing"]),
        Keys: new Set(["Keys", "Accessories"]),
        Bags: new Set(["Bags", "Accessories", "Clothing"]),
        Clothing: new Set(["Clothing", "Accessories", "Bags"])
    };
    return !compatible[a.category]?.has(b.category) && !compatible[b.category]?.has(a.category);
}

function timeSimilarity(a, b) {
    if (!a.eventDate || !b.eventDate) return null;
    const hours = Math.abs(new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime()) / 3600000;
    if (hours > 168) return 0;
    return Math.max(0, 1 - hours / 168);
}

function scorePair(lost, found) {
    if (categoriesConflict(lost, found)) {
        return {
            overallScore: 0,
            scoreBreakdown: { visual: 0, text: 0, attributes: 0, location: 0, time: 0 },
            evidenceSummary: "Reports have conflicting item categories and were excluded.",
            evidenceCoverage: 0,
            hasVisualEvidence: false,
            hasSemanticEmbedding: false,
            eligible: false
        };
    }
    const embeddingsCompatible = compatibleEmbeddings(lost, found);
    const image = embeddingsCompatible ? cosine(lost.imageEmbedding, found.imageEmbedding) : null;
    const lostTextToFoundImage = embeddingsCompatible ? cosine(lost.textEmbedding, found.imageEmbedding) : null;
    const foundTextToLostImage = embeddingsCompatible ? cosine(found.textEmbedding, lost.imageEmbedding) : null;
    const visualScores = [image, lostTextToFoundImage, foundTextToLostImage].filter((value) => value !== null);
    const visual = visualScores.length ? Math.max(...visualScores) : 0;
    const visualEvidence = visualScores.length > 0;
    const text = textSimilarity(lost, found);
    const attributes = categoryAttributes(lost, found);
    const location = locationSimilarity(lost, found);
    const time = timeSimilarity(lost, found);
    const evidence = [
        ["visual", visualEvidence, visual],
        ["text", text > 0, text],
        ["attributes", attributes !== null, attributes],
        ["location", location !== null, location],
        ["time", time !== null, time]
    ];
    const weights = { visual: 40, text: 30, attributes: 10, location: 10, time: 10 };
    let available = 0;
    let weighted = 0;
    for (const [key, present, value] of evidence) {
        if (present) {
            available += weights[key];
            weighted += weights[key] * (value || 0);
        }
    }
    const overall = available ? (weighted / available) * 100 : 0;
    const summary = [
        text > 0.55 ? "Descriptions are semantically related." : "Descriptions provide limited similarity.",
        attributes !== null ? "Structured item attributes were considered." : "Structured attributes were incomplete.",
        location !== null ? "Location information was compared." : "Location was not available.",
        time !== null ? "Event timing was compared." : "Event timing was incomplete."
    ].join(" ");
    return {
        overallScore: Math.round(overall * 10) / 10,
        scoreBreakdown: {
            visual: Math.round((visual || 0) * 100),
            text: Math.round((text || 0) * 100),
            attributes: attributes === null ? 0 : Math.round(attributes * 100),
            location: location === null ? 0 : Math.round(location * 100),
            time: time === null ? 0 : Math.round(time * 100)
        },
        evidenceSummary: summary,
        evidenceCoverage: evidence.filter((entry) => entry[1]).length / evidence.length,
        hasVisualEvidence: visualEvidence,
        hasSemanticEmbedding: embeddingsCompatible && Boolean(lost.textEmbedding?.length && found.textEmbedding?.length),
        eligible: true
    };
}

module.exports = { scorePair, cosine, textSimilarity, categoriesConflict };

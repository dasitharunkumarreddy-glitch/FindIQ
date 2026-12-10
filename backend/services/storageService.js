const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");

const uploadRoot = path.resolve(__dirname, "..", "uploads");
const itemDirectory = path.join(uploadRoot, "items");
const imageCollectionName = "findiq_images";
const maxStoredImageSize = 5 * 1024 * 1024;

function getImageStorageProvider() {
    const provider = process.env.IMAGE_STORAGE_PROVIDER || (process.env.NODE_ENV === "production" ? "mongodb" : "local");
    if (!["local", "mongodb"].includes(provider)) {
        throw new Error("IMAGE_STORAGE_PROVIDER must be 'local' or 'mongodb'.");
    }
    return provider;
}

async function ensureItemDirectory() {
    await fs.mkdir(itemDirectory, { recursive: true });
}

function createStorageKey() {
    return `items/${crypto.randomBytes(24).toString("hex")}.webp`;
}

function resolveSafePath(storageKey) {
    if (typeof storageKey !== "string" || !storageKey.startsWith("items/")) {
        throw new Error("Invalid image storage key.");
    }
    const relativeKey = storageKey.slice("items/".length);
    if (!/^[a-zA-Z0-9_-]+\.webp$/.test(relativeKey)) throw new Error("Invalid image storage key.");
    const resolved = path.resolve(itemDirectory, relativeKey);
    if (path.dirname(resolved) !== path.resolve(itemDirectory)) throw new Error("Invalid image storage path.");
    return resolved;
}

async function storeProcessedImage(buffer, provider = getImageStorageProvider()) {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0 || buffer.length > maxStoredImageSize) {
        throw Object.assign(new Error("Processed image exceeds the 5 MB storage limit."), { status: 413 });
    }
    const key = createStorageKey();
    if (provider === "mongodb") {
        const collection = require("mongoose").connection.collection(imageCollectionName);
        await collection.insertOne({
            _id: key,
            contentType: "image/webp",
            data: buffer,
            size: buffer.length,
            createdAt: new Date()
        });
        return key;
    }
    if (provider !== "local") throw new Error("Unsupported image storage provider.");
    await ensureItemDirectory();
    await fs.writeFile(resolveSafePath(key), buffer, { flag: "wx", mode: 0o600 });
    return key;
}

async function retrieveImage(storageKey, provider = getImageStorageProvider()) {
    if (provider === "mongodb") {
        const collection = require("mongoose").connection.collection(imageCollectionName);
        const image = await collection.findOne({ _id: storageKey }, { projection: { data: 1, contentType: 1 } });
        if (image?.data) {
            if (Buffer.isBuffer(image.data)) return image.data;
            if (typeof image.data.value === "function") return image.data.value(true);
            return Buffer.from(image.data.buffer || image.data);
        }
        return fs.readFile(resolveSafePath(storageKey));
    }
    if (provider !== "local") throw new Error("Unsupported image storage provider.");
    return fs.readFile(resolveSafePath(storageKey));
}

async function deleteImage(storageKey, provider = getImageStorageProvider()) {
    if (!storageKey) return;
    if (provider === "mongodb") {
        const collection = require("mongoose").connection.collection(imageCollectionName);
        await collection.deleteOne({ _id: storageKey });
        return;
    }
    if (provider !== "local") throw new Error("Unsupported image storage provider.");
    try {
        await fs.unlink(resolveSafePath(storageKey));
    } catch (error) {
        if (error.code !== "ENOENT") throw error;
    }
}

module.exports = {
    storeProcessedImage,
    retrieveImage,
    deleteImage,
    getImageStorageProvider,
    itemDirectory,
    imageCollectionName
};

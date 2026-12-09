const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");

const uploadRoot = path.resolve(__dirname, "..", "uploads");
const itemDirectory = path.join(uploadRoot, "items");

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

async function storeProcessedImage(buffer) {
    await ensureItemDirectory();
    const key = createStorageKey();
    await fs.writeFile(resolveSafePath(key), buffer, { flag: "wx", mode: 0o600 });
    return key;
}

async function retrieveImage(storageKey) {
    return fs.readFile(resolveSafePath(storageKey));
}

async function deleteImage(storageKey) {
    if (!storageKey) return;
    try {
        await fs.unlink(resolveSafePath(storageKey));
    } catch (error) {
        if (error.code !== "ENOENT") throw error;
    }
}

module.exports = { storeProcessedImage, retrieveImage, deleteImage, itemDirectory };

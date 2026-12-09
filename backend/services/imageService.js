const sharp = require("sharp");

const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);
const MAX_INPUT_PIXELS = 25_000_000;
const MAX_DIMENSION = 1600;

async function processImage(inputBuffer) {
    if (!Buffer.isBuffer(inputBuffer) || inputBuffer.length === 0) {
        throw Object.assign(new Error("The uploaded file is empty or invalid."), { status: 400 });
    }
    let metadata;
    try {
        metadata = await sharp(inputBuffer, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
    } catch {
        throw Object.assign(new Error("The uploaded file is not a valid supported image."), { status: 415 });
    }
    if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) {
        throw Object.assign(new Error("Only JPEG, PNG and WebP images are supported."), { status: 415 });
    }
    if ((metadata.pages && metadata.pages > 1) || (Array.isArray(metadata.delay) && metadata.delay.length > 1)) {
        throw Object.assign(new Error("Animated or multi-page images are not supported."), { status: 415 });
    }
    if (!metadata.width || !metadata.height || metadata.width * metadata.height > MAX_INPUT_PIXELS) {
        throw Object.assign(new Error("Image dimensions exceed the allowed limit."), { status: 413 });
    }
    try {
        const output = await sharp(inputBuffer, { limitInputPixels: MAX_INPUT_PIXELS, animated: false })
            .rotate()
            .resize({ width: MAX_DIMENSION, height: MAX_DIMENSION, fit: "inside", withoutEnlargement: true })
            .webp({ quality: 82, effort: 5 })
            .toBuffer({ resolveWithObject: true });
        return {
            buffer: output.data,
            mimeType: "image/webp",
            size: output.data.length,
            width: output.info.width,
            height: output.info.height
        };
    } catch {
        throw Object.assign(new Error("The image could not be decoded or processed."), { status: 415 });
    }
}

module.exports = { processImage };

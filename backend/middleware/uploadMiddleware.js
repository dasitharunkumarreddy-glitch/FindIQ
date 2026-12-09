const multer = require("multer");

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 20, parts: 21 },
    fileFilter: (req, file, callback) => {
        if (file.fieldname !== "image") {
            return callback(new multer.MulterError("LIMIT_UNEXPECTED_FILE", file.fieldname));
        }
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
            return callback(Object.assign(new Error("Only JPEG, PNG and WebP images are supported."), { status: 415 }));
        }
        callback(null, true);
    }
});

function handleUploadError(error, req, res, next) {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
        const messages = {
            LIMIT_FILE_SIZE: "Image exceeds the 5 MB maximum.",
            LIMIT_FILE_COUNT: "Only one image is allowed per report.",
            LIMIT_UNEXPECTED_FILE: "The image must be submitted using the image field.",
            LIMIT_FIELD_COUNT: "Too many form fields were submitted.",
            LIMIT_PART_COUNT: "Too many multipart parts were submitted."
        };
        return res.status(400).json({ success: false, message: messages[error.code] || "Invalid multipart image upload." });
    }
    if (error.status) {
        return res.status(error.status).json({ success: false, message: error.message });
    }
    return res.status(400).json({ success: false, message: error.message || "Invalid image upload." });
}

module.exports = { singleImageUpload: upload.single("image"), handleUploadError };

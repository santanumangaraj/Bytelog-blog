import multer from "multer";
import fs from "fs";
import path from "path";
import crypto from "crypto";

// Ensure temporary directory exists dynamically
const tempDir = path.resolve("public/temp");
if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
}

const fileFilter = (req, file, cb) => {
    // Validate MIME type
    const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedMimeTypes.includes(file.mimetype)) {
        return cb(Object.assign(new Error("Only image files (JPEG, PNG, WEBP, GIF) are allowed!"), { statusCode: 400 }), false);
    }

    // Validate Extension
    const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp", ".gif"];
    const fileExt = path.extname(file.originalname).toLowerCase();
    if (!allowedExtensions.includes(fileExt)) {
        return cb(Object.assign(new Error("Invalid file extension! Only image files are allowed."), { statusCode: 400 }), false);
    }

    cb(null, true);
};

// Kept in memory and sent to storage by auth.service.js only after the
// sign-up checks pass, so a rejected sign-up never leaves an orphan file.
const uploadAvatar = multer({
    fileFilter,
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024 // 5 MB limit
    }
});

const blogStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, tempDir);
    },
    filename: function (req, file, cb) {
        // Safe randomized server-side filename, ignore client original path
        const fileExt = path.extname(file.originalname).toLowerCase();
        const uniqueName = `${Date.now()}-${crypto.randomUUID()}${fileExt}`;
        cb(null, uniqueName);
    }
});

const uploadBlogImage = multer({
    storage: blogStorage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024 // 5 MB limit
    }
});

// Runs after uploadBlogImage. Once a controller queues the image it sets
// res.locals.imageQueued and the worker deletes the file. Every other ending
// (refused, failed, idempotent replay) deletes it here, so temp never fills up.
const cleanupUnqueuedUploads = (req, res, next) => {
    res.on("finish", () => {
        if (res.locals.imageQueued) return;
        for (const file of Object.values(req.files || {}).flat()) {
            fs.promises.unlink(file.path).catch(() => {});
        }
    });
    next();
};

export {
    cleanupUnqueuedUploads,
    uploadAvatar,
    uploadBlogImage
};
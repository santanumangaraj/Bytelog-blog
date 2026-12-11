import { GetObjectCommand } from "@aws-sdk/client-s3";
import s3, { bucketName } from "../config/s3.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// Only files this app itself uploads can be served — never any other key.
const ALLOWED_KEY = /^uploads\/(userAvatars|blogImage)\/[A-Za-z0-9._-]+$/;

/*
 * Streams an image from the (private) bucket. Used when the storage provider's
 * free plan has no public buckets: the database stores
 *   <S3_PUBLIC_BASE_URL>/uploads/...   and this route answers it.
 */
const streamMedia = asyncHandler(async (req, res) => {
    const parts = Array.isArray(req.params.key) ? req.params.key : [req.params.key];
    const key = parts.join("/");

    if (!ALLOWED_KEY.test(key) || key.includes("..")) {
        throw new ApiError(404, "File not found");
    }

    let object;
    try {
        object = await s3.send(new GetObjectCommand({ Bucket: bucketName, Key: key }));
    } catch (error) {
        if (error?.name === "NoSuchKey" || error?.$metadata?.httpStatusCode === 404) {
            throw new ApiError(404, "File not found");
        }
        throw error;
    }

    res.setHeader("Content-Type", object.ContentType || "application/octet-stream");
    if (object.ContentLength !== undefined) res.setHeader("Content-Length", object.ContentLength);
    // Keys are unique per upload (random name or job id), so a week of caching is safe.
    res.setHeader("Cache-Control", "public, max-age=604800");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    res.setHeader("X-Content-Type-Options", "nosniff");

    object.Body.on("error", () => res.destroy());
    object.Body.pipe(res);
});

export { streamMedia };

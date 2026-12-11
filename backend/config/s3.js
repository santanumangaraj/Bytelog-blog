import "dotenv/config";
import { S3Client } from "@aws-sdk/client-s3";

/*
 * Object storage config — works with any S3-compatible provider
 * (AWS S3, Cloudflare R2, Backblaze B2, MinIO ...).
 *
 * New names (preferred)          Old names (still accepted)
 *   S3_BUCKET_NAME                 AWS_BUCKET_NAME
 *   S3_ACCESS_KEY_ID               AWS_ACCESS_KEY_ID
 *   S3_SECRET_ACCESS_KEY           AWS_SECRET_ACCESS_KEY (or AWS_SCERET_ACCESS_KEY)
 *   S3_REGION                      AWS_REGION   (use "auto" for Cloudflare R2)
 *
 * Optional:
 *   S3_ENDPOINT          e.g. https://<account>.r2.cloudflarestorage.com  (leave empty for AWS)
 *   S3_PUBLIC_BASE_URL   address that serves the images, no trailing slash. Either a public
 *                        bucket (https://images.yourdomain.com) or this app's own
 *                        /api/v2/media route for a PRIVATE bucket, e.g.
 *                        https://your-frontend.vercel.app/api/v2/media
 *                        (leave empty for the AWS default)
 *   S3_FORCE_PATH_STYLE  "true" for providers that need path-style URLs (MinIO)
 */
const env = process.env;

const bucketName = env.S3_BUCKET_NAME || env.AWS_BUCKET_NAME;
const region = env.S3_REGION || env.AWS_REGION;
const accessKeyId = env.S3_ACCESS_KEY_ID || env.AWS_ACCESS_KEY_ID;
const secretAccessKey =
    env.S3_SECRET_ACCESS_KEY || env.AWS_SECRET_ACCESS_KEY || env.AWS_SCERET_ACCESS_KEY;
const endpoint = env.S3_ENDPOINT || undefined;
const publicBaseUrl = (env.S3_PUBLIC_BASE_URL || "").replace(/\/+$/, "");

if (!region || !accessKeyId || !secretAccessKey || !bucketName) {
    throw new Error(
        "Missing storage environment variables: S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY and S3_BUCKET_NAME (the old AWS_* names also work)"
    );
}

if (endpoint && !publicBaseUrl) {
    throw new Error(
        "S3_PUBLIC_BASE_URL is required when S3_ENDPOINT is set (the public address that serves your bucket)"
    );
}

const s3 = new S3Client({
    region,
    endpoint,
    forcePathStyle: env.S3_FORCE_PATH_STYLE === "true",
    credentials: { accessKeyId, secretAccessKey },
});

/** Public https address for an object key, for any provider. */
const buildPublicUrl = (key) => {
    const cleanKey = String(key).replace(/^\/+/, "");
    if (publicBaseUrl) return `${publicBaseUrl}/${cleanKey}`;
    return `https://${bucketName}.s3.${region}.amazonaws.com/${cleanKey}`;
};

export { bucketName, buildPublicUrl };
export default s3;

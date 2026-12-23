import path from "path"
import crypto from "crypto"
import { PutObjectCommand } from "@aws-sdk/client-s3"
import s3, { bucketName, buildPublicUrl } from "../config/s3.js"
import { delBlogImgQueue } from "../queues/blog.queue.js"

// Puts an uploaded (in-memory) file in storage under `folder`.
const uploadToStorage = async (file, folder) => {
    const safeExt = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, "")
    const key = `${folder}/${Date.now()}-${crypto.randomUUID()}${safeExt}`
    await s3.send(new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
    }))
    return { key, url: buildPublicUrl(key) }
}

// Deletes a stored file in the background (same job the blog delete uses;
// it takes any storage key and retries on failure).
const deleteFromStorage = (key) =>
    key
        ? delBlogImgQueue.add("del-blog-img-process", { coverImageKey: key }, {
            attempts: 5,
            backoff: { type: "exponential", delay: 5000 },
            removeOnComplete: true,
            removeOnFail: false,
        })
        : null

export { uploadToStorage, deleteFromStorage }

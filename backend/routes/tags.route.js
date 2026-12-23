import { Router } from "express"
import { createTagRequest, fetchedAllTags } from "../controllers/tags.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js"
import { doValidate } from "../middlewares/validate.middleware.js"
import { reportRateLimiter } from "../middlewares/rateLimit.middleware.js"
import { tagRequestSchema } from "../validations/admin.validation.js"

const router = Router()

router.get("/", fetchedAllTags)
// Writers ask for a missing tag; reuses the report limiter (10 an hour).
router.post("/requests", reportRateLimiter, verifyJWT, doValidate(tagRequestSchema), createTagRequest)

export default router

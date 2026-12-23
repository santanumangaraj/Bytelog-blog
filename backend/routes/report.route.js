import { Router } from "express"
import { verifyJWT } from "../middlewares/auth.middleware.js"
import { doValidate } from "../middlewares/validate.middleware.js"
import { reportRateLimiter } from "../middlewares/rateLimit.middleware.js"
import { createReport } from "../controllers/report.controller.js"
import { createReportSchema } from "../validations/report.validation.js"

const router = Router()

router.post("/", reportRateLimiter, verifyJWT, doValidate(createReportSchema), createReport)

export default router

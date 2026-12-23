import { Router } from "express"
import { fetchedPublicSettings } from "../controllers/report.controller.js"

const router = Router()

// Site name, description and maintenance flag, for the public site.
router.get("/public", fetchedPublicSettings)

export default router

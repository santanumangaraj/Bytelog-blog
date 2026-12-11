import { Router } from "express";
import { streamMedia } from "../controllers/media.controller.js";

const router = Router();

router.get("/*key", streamMedia);

export default router;

import { Router } from "express";
import { createShortUrl, redirectFromShortUrl } from "../controllers/shortUrl.controller.js";

const router = Router();

router.post("/api/create", createShortUrl);
router.get("/:shortUrl", redirectFromShortUrl);

export default router;

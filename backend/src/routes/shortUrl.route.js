import { Router } from "express";
import { createShortUrl, redirectFromShortUrl } from "../controllers/shortUrl.controller.js";
import { attachUser } from "../middleware/attachUser.js";

const router = Router();

router.post("/api/create", attachUser, createShortUrl);
router.get("/:shortUrl", redirectFromShortUrl);

export default router;

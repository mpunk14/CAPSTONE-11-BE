import { Router } from "express";
import { testUpload } from "../controllers/uploadController";
import { createImageUpload, uploadSingleImage } from "../middlewares/uploadMiddleware";
import { verifyToken } from "../middlewares/authMiddleware";

const router = Router();

router.post("/", uploadSingleImage("image"), testUpload);
router.post("/profile", verifyToken, createImageUpload("simba/profiles").single("avatar"), testUpload);

export default router;

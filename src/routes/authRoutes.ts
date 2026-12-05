import { Router } from "express";
import { login, register, getMyProfile, updateMyProfile } from "../controllers/authControllers";
import { verifyToken } from "../middlewares/authMiddleware";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.get("/profile", verifyToken, getMyProfile);
router.patch("/profile", verifyToken, updateMyProfile);

export default router;

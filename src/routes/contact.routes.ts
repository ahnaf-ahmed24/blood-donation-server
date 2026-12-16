import { Router } from "express";
import { submitContact, listContacts } from "../controllers/contact.controller";
import { requireAuth, requireAdmin } from "../middlewares/auth";

const router = Router();

router.post("/", submitContact);
router.get("/", requireAuth, requireAdmin, listContacts);

export default router;

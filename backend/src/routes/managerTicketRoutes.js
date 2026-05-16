import express from "express";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { requireRole } from "../middlewares/roleMiddleware.js";
import { validate, ticketSchemas } from "../middlewares/validate.js";
import { listManagerTickets } from "../controllers/ticketController.js";

const router = express.Router();

router.use(authMiddleware);
router.use(requireRole("MANAGER"));

router.get("/", validate(ticketSchemas.managerList), listManagerTickets);

export default router;

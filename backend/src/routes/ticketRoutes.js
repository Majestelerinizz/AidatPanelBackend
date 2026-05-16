import express from "express";
import { authMiddleware } from "../middlewares/authMiddleware.js";
import { requireRole } from "../middlewares/roleMiddleware.js";
import { validate, ticketSchemas } from "../middlewares/validate.js";
import {
  createTicket,
  listMyTickets,
  getTicketById,
  patchTicketStatus,
  patchTicketAssign,
  postTicketComment,
  getTicketComments,
} from "../controllers/ticketController.js";

const router = express.Router();

router.use(authMiddleware);

router.post("/", validate(ticketSchemas.create), createTicket);
router.get("/my", validate(ticketSchemas.listMy), listMyTickets);
router.get(
  "/:id/comments",
  validate(ticketSchemas.listComments),
  getTicketComments
);
router.post(
  "/:id/comments",
  validate(ticketSchemas.addComment),
  postTicketComment
);
router.patch(
  "/:id/status",
  requireRole("MANAGER"),
  validate(ticketSchemas.updateStatus),
  patchTicketStatus
);
router.patch(
  "/:id/assign",
  requireRole("MANAGER"),
  validate(ticketSchemas.assignTicket),
  patchTicketAssign
);
router.get("/:id", validate(ticketSchemas.ticketIdParams), getTicketById);

export default router;

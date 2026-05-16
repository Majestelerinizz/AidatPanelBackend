import {
  createTicketService,
  listMyTicketsService,
  getTicketByIdService,
  listManagerTicketsService,
  updateTicketStatusService,
  assignTicketService,
  addCommentService,
  listCommentsService,
} from "../services/ticketService.js";
import { prisma } from "../config/db.js";

const errorMessages = {
  USER_NOT_FOUND: { status: 404, message: "Kullanıcı bulunamadı." },
  NOT_FOUND: { status: 404, message: "Talep bulunamadı." },
  FORBIDDEN: { status: 403, message: "Bu talebe erişim yetkiniz yok." },
  RESIDENT_NO_APARTMENT: {
    status: 400,
    message: "Daire atanmadan talep açamazsınız.",
  },
  MANAGER_APARTMENT_REQUIRED: {
    status: 400,
    message: "Yönetici talebi için apartmentId gerekli.",
  },
  APARTMENT_NOT_MANAGED: {
    status: 403,
    message: "Bu daire sizin yönetiminizde değil.",
  },
  ASSIGNEE_NOT_FOUND: {
    status: 404,
    message: "Atanacak kullanıcı bulunamadı.",
  },
  ASSIGNEE_NOT_MANAGER: {
    status: 400,
    message: "Talepler yalnızca yönetici (MANAGER) kullanıcılara atanabilir.",
  },
};

function handleError(res, code) {
  const e = errorMessages[code] ?? { status: 400, message: "İşlem başarısız." };
  return res.status(e.status).json({ success: false, message: e.message });
}

async function viewerApartmentId(userId) {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { apartmentId: true },
  });
  return u?.apartmentId ?? null;
}

export const createTicket = async (req, res) => {
  const body = req.validated?.body ?? req.body;
  const { title, description, category, priority, apartmentId, imageUrls } = body;
  const result = await createTicketService({
    userId: req.user.id,
    role: req.user.role,
    title,
    description,
    category,
    priority: priority ?? "MEDIUM",
    apartmentIdFromBody: apartmentId,
    imageUrls: imageUrls ?? [],
  });
  if (result.error) return handleError(res, result.error);
  return res.status(201).json({ success: true, data: result.ticket });
};

export const listMyTickets = async (req, res) => {
  const q = req.validated?.query ?? req.query;
  const { status, category, priority, page, limit } = q;
  const out = await listMyTicketsService(req.user.id, {
    status,
    category,
    priority,
    page,
    limit,
  });
  return res.json({ success: true, data: out.data, pagination: out.pagination });
};

export const getTicketById = async (req, res) => {
  const ticketId = req.validated?.params?.id ?? req.params.id;
  const aptId = await viewerApartmentId(req.user.id);
  const result = await getTicketByIdService(
    ticketId,
    req.user.id,
    req.user.role,
    aptId
  );
  if (result.error === "NOT_FOUND") return handleError(res, "NOT_FOUND");
  if (result.error === "FORBIDDEN") return handleError(res, "FORBIDDEN");
  return res.json({ success: true, data: result.ticket });
};

export const listManagerTickets = async (req, res) => {
  const q = req.validated?.query ?? req.query;
  const { buildingId, status, category, priority, page, limit } = q;
  const out = await listManagerTicketsService(req.user.id, {
    buildingId,
    status,
    category,
    priority,
    page,
    limit,
  });
  return res.json({ success: true, data: out.data, pagination: out.pagination });
};

export const patchTicketStatus = async (req, res) => {
  const ticketId = req.validated?.params?.id ?? req.params.id;
  const status = req.validated?.body?.status ?? req.body.status;
  const result = await updateTicketStatusService(
    ticketId,
    req.user.id,
    status
  );
  if (result.error === "NOT_FOUND") return handleError(res, "NOT_FOUND");
  if (result.error === "FORBIDDEN") return handleError(res, "FORBIDDEN");
  return res.json({ success: true, data: result.ticket });
};

export const patchTicketAssign = async (req, res) => {
  const ticketId = req.validated?.params?.id ?? req.params.id;
  const assignedToUserId =
    req.validated?.body?.assignedToUserId ?? req.body.assignedToUserId;
  const result = await assignTicketService(ticketId, req.user.id, assignedToUserId);
  if (result.error === "NOT_FOUND") return handleError(res, "NOT_FOUND");
  if (result.error === "FORBIDDEN") return handleError(res, "FORBIDDEN");
  if (result.error === "ASSIGNEE_NOT_FOUND") return handleError(res, "ASSIGNEE_NOT_FOUND");
  if (result.error === "ASSIGNEE_NOT_MANAGER") return handleError(res, "ASSIGNEE_NOT_MANAGER");
  return res.json({ success: true, data: result.ticket });
};

export const postTicketComment = async (req, res) => {
  const ticketId = req.validated?.params?.id ?? req.params.id;
  const message = req.validated?.body?.message ?? req.body.message;
  const aptId = await viewerApartmentId(req.user.id);
  const result = await addCommentService(
    ticketId,
    req.user.id,
    req.user.role,
    message
  );
  if (result.error === "NOT_FOUND") return handleError(res, "NOT_FOUND");
  if (result.error === "FORBIDDEN") return handleError(res, "FORBIDDEN");
  return res.status(201).json({
    success: true,
    message: "Yorum eklendi.",
  });
};

export const getTicketComments = async (req, res) => {
  const ticketId = req.validated?.params?.id ?? req.params.id;
  const aptId = await viewerApartmentId(req.user.id);
  const result = await listCommentsService(
    ticketId,
    req.user.id,
    req.user.role,
    aptId
  );
  if (result.error === "NOT_FOUND") return handleError(res, "NOT_FOUND");
  if (result.error === "FORBIDDEN") return handleError(res, "FORBIDDEN");
  return res.json({ success: true, data: result.data });
};

import { prisma } from "../config/db.js";
import {
  notifyTicketAssigned,
  notifyTicketComment,
  notifyTicketCreated,
  notifyTicketStatusChanged,
} from "./ticketNotify.js";

const ticketInclude = {
  user: { select: { id: true, name: true } },
  assignedTo: { select: { id: true, name: true, role: true } },
  apartment: {
    select: {
      id: true,
      buildingId: true,
      building: { select: { id: true, managerId: true } },
    },
  },
};

export function toTicketDto(ticket) {
  if (!ticket) return null;
  return {
    id: ticket.id,
    title: ticket.title,
    description: ticket.description,
    category: ticket.category,
    priority: ticket.priority,
    status: ticket.status,
    createdByUserId: ticket.userId,
    createdByUserName: ticket.user?.name ?? null,
    apartmentId: ticket.apartmentId,
    buildingId: ticket.apartment?.buildingId ?? null,
    assignedToUserId: ticket.assignedToUserId,
    assignedToUserName: ticket.assignedTo?.name ?? null,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
    closedAt: ticket.closedAt,
    resolvedAt: ticket.resolvedAt ?? null,
    lastMessage: ticket.lastMessage,
    lastMessageAt: ticket.lastMessageAt,
    imageUrls: ticket.imageUrls ?? [],
  };
}

function canViewTicket(ticket, viewerId, viewerRole, viewerApartmentId) {
  if (!ticket?.apartment?.building) return false;
  const managerId = ticket.apartment.building.managerId;
  if (viewerRole === "MANAGER" && managerId === viewerId) return true;
  if (viewerRole === "RESIDENT") {
    if (ticket.userId === viewerId) return true;
    if (viewerApartmentId && ticket.apartmentId === viewerApartmentId) return true;
  }
  return false;
}

const statusLabels = {
  OPEN: "Açık",
  IN_PROGRESS: "İşlemde",
  RESOLVED: "Çözüldü",
  CLOSED: "Kapatıldı",
};

export async function createTicketService({
  userId,
  role,
  title,
  description,
  category,
  priority = "MEDIUM",
  apartmentIdFromBody,
  imageUrls = [],
}) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { apartmentId: true, role: true },
  });
  if (!user) return { error: "USER_NOT_FOUND" };

  let apartmentId;
  if (role === "RESIDENT") {
    if (!user.apartmentId) return { error: "RESIDENT_NO_APARTMENT" };
    apartmentId = user.apartmentId;
  } else if (role === "MANAGER") {
    if (!apartmentIdFromBody) return { error: "MANAGER_APARTMENT_REQUIRED" };
    const apt = await prisma.apartment.findFirst({
      where: {
        id: apartmentIdFromBody,
        building: { managerId: userId },
      },
      select: { id: true },
    });
    if (!apt) return { error: "APARTMENT_NOT_MANAGED" };
    apartmentId = apartmentIdFromBody;
  } else {
    return { error: "FORBIDDEN" };
  }

  const ticket = await prisma.ticket.create({
    data: {
      title,
      description,
      category,
      priority,
      apartmentId,
      userId,
      imageUrls: imageUrls.length ? imageUrls : [],
    },
    include: ticketInclude,
  });

  notifyTicketCreated(ticket);

  return { ticket: toTicketDto(ticket) };
}

export async function listMyTicketsService(userId, { status, category, priority, page, limit }) {
  const skip = (page - 1) * limit;
  const where = {
    userId,
    ...(status && { status }),
    ...(category && { category }),
    ...(priority && { priority }),
  };

  const [items, total] = await Promise.all([
    prisma.ticket.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: ticketInclude,
    }),
    prisma.ticket.count({ where }),
  ]);

  return {
    data: items.map((t) => toTicketDto(t)),
    pagination: { page, limit, total },
  };
}

export async function getTicketByIdService(ticketId, viewerId, viewerRole, viewerApartmentId) {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: ticketInclude,
  });
  if (!ticket) return { error: "NOT_FOUND" };
  if (!canViewTicket(ticket, viewerId, viewerRole, viewerApartmentId)) {
    return { error: "FORBIDDEN" };
  }
  return { ticket: toTicketDto(ticket) };
}

export async function listManagerTicketsService(
  managerId,
  { buildingId, status, category, priority, page, limit }
) {
  const skip = (page - 1) * limit;
  const where = {
    apartment: {
      building: {
        managerId,
        ...(buildingId ? { id: buildingId } : {}),
      },
    },
    ...(status && { status }),
    ...(category && { category }),
    ...(priority && { priority }),
  };

  const [items, total] = await Promise.all([
    prisma.ticket.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: ticketInclude,
    }),
    prisma.ticket.count({ where }),
  ]);

  return {
    data: items.map((t) => toTicketDto(t)),
    pagination: { page, limit, total },
  };
}

export async function updateTicketStatusService(ticketId, managerId, newStatus) {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: ticketInclude,
  });
  if (!ticket) return { error: "NOT_FOUND" };
  if (ticket.apartment.building.managerId !== managerId) return { error: "FORBIDDEN" };

  const now = new Date();
  const label = statusLabels[newStatus] ?? newStatus;
  const statusTimelineMessage = `Durum güncellendi: ${label}`;

  const data = {
    status: newStatus,
    lastMessage: statusTimelineMessage,
    lastMessageAt: now,
  };

  if (newStatus === "OPEN" || newStatus === "IN_PROGRESS") {
    data.closedAt = null;
    data.resolvedAt = null;
  } else if (newStatus === "RESOLVED") {
    data.closedAt = null;
    data.resolvedAt = now;
  } else if (newStatus === "CLOSED") {
    data.closedAt = now;
  }

  await prisma.$transaction([
    prisma.ticket.update({
      where: { id: ticketId },
      data,
    }),
    prisma.ticketUpdate.create({
      data: {
        ticketId,
        message: statusTimelineMessage,
        fromRole: "MANAGER",
      },
    }),
  ]);

  const updated = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: ticketInclude,
  });
  notifyTicketStatusChanged(updated, managerId, label);
  return { ticket: toTicketDto(updated) };
}

export async function assignTicketService(ticketId, managerId, assignedToUserId) {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: ticketInclude,
  });
  if (!ticket) return { error: "NOT_FOUND" };
  if (ticket.apartment.building.managerId !== managerId) return { error: "FORBIDDEN" };

  const now = new Date();
  let timelineMessage;

  if (assignedToUserId === null) {
    timelineMessage = "Atama kaldırıldı.";
  } else {
    const assignee = await prisma.user.findUnique({
      where: { id: assignedToUserId },
      select: { id: true, name: true, role: true },
    });
    if (!assignee) return { error: "ASSIGNEE_NOT_FOUND" };
    if (assignee.role !== "MANAGER") return { error: "ASSIGNEE_NOT_MANAGER" };
    timelineMessage = `Atandı: ${assignee.name}`;
  }

  await prisma.$transaction([
    prisma.ticket.update({
      where: { id: ticketId },
      data: {
        assignedToUserId,
        lastMessage: timelineMessage,
        lastMessageAt: now,
      },
    }),
    prisma.ticketUpdate.create({
      data: {
        ticketId,
        message: timelineMessage,
        fromRole: "MANAGER",
      },
    }),
  ]);

  const updated = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: ticketInclude,
  });
  if (assignedToUserId) {
    notifyTicketAssigned(updated, managerId, assignedToUserId, timelineMessage);
  }
  return { ticket: toTicketDto(updated) };
}

export async function addCommentService(ticketId, userId, role, message) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { apartmentId: true },
  });

  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: ticketInclude,
  });
  if (!ticket) return { error: "NOT_FOUND" };
  if (!canViewTicket(ticket, userId, role, user?.apartmentId ?? null)) {
    return { error: "FORBIDDEN" };
  }

  await prisma.$transaction([
    prisma.ticketUpdate.create({
      data: {
        ticketId,
        message,
        fromRole: role,
      },
    }),
    prisma.ticket.update({
      where: { id: ticketId },
      data: {
        lastMessage: message,
        lastMessageAt: new Date(),
      },
    }),
  ]);

  notifyTicketComment(ticket, userId, role, message);

  return { ok: true };
}

export async function listCommentsService(ticketId, userId, role, viewerApartmentId) {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: ticketInclude,
  });
  if (!ticket) return { error: "NOT_FOUND" };
  if (!canViewTicket(ticket, userId, role, viewerApartmentId)) {
    return { error: "FORBIDDEN" };
  }

  const updates = await prisma.ticketUpdate.findMany({
    where: { ticketId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      message: true,
      fromRole: true,
      createdAt: true,
    },
  });

  return { data: updates };
}

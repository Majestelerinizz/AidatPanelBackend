import { notifyUsers } from "./notificationService.js";

/** Yeni talep: binanın yöneticisine (oluşturan yönetici değilse). */
export function notifyTicketCreated(ticket) {
  const managerId = ticket.apartment.building.managerId;
  if (managerId === ticket.userId) return;
  void notifyUsers([managerId], {
    title: "Yeni talep",
    body: ticket.title,
    data: { ticketId: ticket.id, event: "created" },
  });
}

/** Durum değişti: oluşturana ve varsa atanan yöneticiye (işlemi yapan hariç). */
export function notifyTicketStatusChanged(ticket, actingManagerId, label) {
  const recipients = new Set();
  if (ticket.userId && ticket.userId !== actingManagerId) recipients.add(ticket.userId);
  if (ticket.assignedToUserId && ticket.assignedToUserId !== actingManagerId) {
    recipients.add(ticket.assignedToUserId);
  }
  void notifyUsers([...recipients], {
    title: "Talep güncellendi",
    body: `Durum: ${label}`,
    data: { ticketId: ticket.id, event: "status", status: ticket.status },
  });
}

/** Yorum: karşı tarafa (işlemi yapan hariç). */
export function notifyTicketComment(ticket, commenterId, commenterRole, preview) {
  const managerId = ticket.apartment.building.managerId;
  const recipients = new Set();

  if (commenterRole === "MANAGER") {
    if (ticket.userId !== commenterId) recipients.add(ticket.userId);
    if (ticket.assignedToUserId && ticket.assignedToUserId !== commenterId) {
      recipients.add(ticket.assignedToUserId);
    }
  } else {
    if (managerId !== commenterId) recipients.add(managerId);
  }

  const body = preview.length > 120 ? `${preview.slice(0, 117)}...` : preview;
  void notifyUsers([...recipients], {
    title: "Talebe yeni mesaj",
    body,
    data: { ticketId: ticket.id, event: "comment" },
  });
}

/** Atama: yeni atanan yöneticiye (işlemi yapan hariç). */
export function notifyTicketAssigned(ticket, actingManagerId, assigneeId, timelineMessage) {
  if (!assigneeId || assigneeId === actingManagerId) return;
  void notifyUsers([assigneeId], {
    title: "Size talep atandı",
    body: timelineMessage,
    data: { ticketId: ticket.id, event: "assigned" },
  });
}

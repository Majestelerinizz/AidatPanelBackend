import { prisma } from "../config/db.js";

/**
 * Ticket ile ilgili uygulama içi bildirim + isteğe bağlı FCM.
 * Hata durumunda loglar; çağıran işlemin başarısını etkilemez.
 */

export async function notifyUsers(userIds, { title, body, data = {} }) {
  const ids = [...new Set((userIds || []).filter(Boolean))];
  if (!ids.length) return;

  try {
    await prisma.notification.createMany({
      data: ids.map((userId) => ({
        userId,
        title,
        body,
        type: "TICKET_UPDATE",
        data: Object.keys(data).length ? data : undefined,
      })),
    });
  } catch (e) {
    console.error("[notificationService] DB bildirim:", e.message);
  }

  sendFcmFireAndForget(ids, title, body, data);
}

function sendFcmFireAndForget(userIds, title, body, data) {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw?.trim()) return;

  Promise.resolve()
    .then(() => sendFcmToUsers(userIds, title, body, data))
    .catch((e) => console.error("[notificationService] FCM:", e.message));
}

async function sendFcmToUsers(userIds, title, body, data) {
  let credential;
  try {
    credential = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  } catch {
    console.error("[notificationService] FCM: FIREBASE_SERVICE_ACCOUNT_JSON geçerli JSON değil");
    return;
  }

  const { default: admin } = await import("firebase-admin");

  try {
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert(credential),
      });
    }
  } catch (e) {
    console.error("[notificationService] FCM init:", e.message);
    return;
  }

  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { fcmToken: true },
  });
  const tokens = [...new Set(users.map((u) => u.fcmToken).filter(Boolean))];
  if (!tokens.length) return;

  const dataPayload = {};
  for (const [k, v] of Object.entries({ ...data, title, body })) {
    dataPayload[k] = v == null ? "" : String(v);
  }

  await admin.messaging().sendEachForMulticast({
    tokens,
    notification: { title, body },
    data: dataPayload,
  });
}

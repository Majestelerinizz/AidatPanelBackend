# AidatPanel backend — güncel özet (fiili kod)

Bu dosya **repo içindeki gerçek Express mount’ları** ile uyumludur. `AIDATPANEL.md` içindeki eski `/api/...` tabloları taslak olabilir; **doğruluk kaynağı** bu dosya + `src/` altındaki route dosyalarıdır.

**Taban URL (local):** `http://localhost:2773/api/v1`  
Ön ek: **`/api/v1`**

---

## Güvenlik

- **`.env` asla commit edilmez**; içeriği **chat, ekran görüntüsü, public kanal** ile paylaşma.
- Sızıntı ihtimalinde: **Neon database şifresini rotate** et, **`JWT_SECRET` / `REFRESH_TOKEN_SECRET`** üret ve değiştir.
- Şablon: **`backend/.env.example`**.

---

## Ortam değişkenleri (`.env`)

| Değişken | Zorunlu | Açıklama |
|----------|---------|----------|
| `DATABASE_URL` | Evet | Neon PostgreSQL (sslmode=require) |
| `JWT_SECRET` | Evet | Access token iması |
| `REFRESH_TOKEN_SECRET` | Evet | Refresh token iması |
| `JWT_EXPIRES_IN` | Hayır | Örn. `15m` |
| `REFRESH_TOKEN_EXPIRES_IN` | Hayır | Örn. `30d` |
| `PORT` | Hayır | Varsayılan `2773` |
| `NODE_ENV` | Hayır | `development` / `production` |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Hayır | Firebase hizmet hesabı JSON **string**; set ise ticket bildirimlerinde FCM dener |

Kurulum: `.env.example` → kopyala `.env` → değerleri doldur.

---

## Auth — `/api/v1/auth`

| Method | Path | Auth | Açıklama |
|--------|------|------|----------|
| POST | `/auth/register` | Yok | Yönetici kaydı (mevcut kodda rol MANAGER) |
| POST | `/auth/login` | Yok | Body: `identifier`, `password` |
| POST | `/auth/refresh` | Yok | Body: `refreshToken` |
| POST | `/auth/logout` | Bearer | Stateless çıkış cevabı |
| PATCH | `/auth/fcm-token` | Bearer | Body: `{ "fcmToken": "..." }` veya `{ "fcmToken": null }` |

Tüm `/auth` rotaları **rate limit** altındadır (`authLimiter`).

---

## Sağlık — rate limit dışı

| Method | Path | Açıklama |
|--------|------|----------|
| GET | `/api/v1/health` | `{ "ok": true, "service": "aidatpanel-api" }` |

---

## Bina / daire

| Method | Path | Not |
|--------|------|-----|
| — | `/api/v1/buildings/...` | `buildingRoutes.js` |
| — | `/api/v1/buildings/:buildingId/apartments/...` | `apartmentRoutes.js` |

*(Detay path’ler için ilgili route dosyalarına bakın.)*

---

## Ticket (arıza / talep) — `/api/v1/tickets` ve `/api/v1/manager/tickets`

| Method | Path | Kim |
|--------|------|-----|
| POST | `/tickets` | RESIDENT, MANAGER |
| GET | `/tickets/my` | RESIDENT, MANAGER |
| GET | `/tickets/:id/comments` | Yetkili |
| POST | `/tickets/:id/comments` | Yetkili |
| PATCH | `/tickets/:id/status` | MANAGER (bina yöneticisi) |
| PATCH | `/tickets/:id/assign` | MANAGER (bina yöneticisi) |
| GET | `/tickets/:id` | Yetkili |

| GET | `/manager/tickets` | MANAGER (`?buildingId=` vb.) |

**Ticket DTO alanları (özet):** `id`, `title`, `description`, `category`, `priority`, `status`, `createdByUserId`, `createdByUserName`, `apartmentId`, `buildingId`, `assignedToUserId`, `assignedToUserName`, `createdAt`, `updatedAt`, `closedAt`, `resolvedAt`, `lastMessage`, `lastMessageAt`, `imageUrls`.

**Durum / zaman:** `closedAt` yalnızca `CLOSED`. `resolvedAt` `RESOLVED` ve açılışta sıfırlanır. Durum PATCH `lastMessage` günceller.

**Bildirimler:** Ticket olaylarında `Notification` (`TICKET_UPDATE`) + isteğe bağlı FCM. Bkz. `src/services/ticketNotify.js`, `notificationService.js`.

---

## Postman hızlı sıra

1. `{{base}}` = `http://localhost:2773/api/v1`
2. `POST {{base}}/auth/login` → `accessToken` env’e yaz
3. `PATCH {{base}}/auth/fcm-token` + Bearer + body `fcmToken` (test veya gerçek token)
4. Ticket istekleri + Bearer

---

## Komutlar

```bash
cd backend
npm install
npx prisma generate
npx prisma db push   # veya migrate
npm run dev
npm test             # smoke: GET /health
```

---

## Önemli kaynak dosyalar

| Dosya | Rol |
|--------|-----|
| `index.js` | `connectDB`, sunucu dinleme |
| `src/app.js` | `buildApp()` — middleware + rotalar |
| `src/services/ticketService.js` | Ticket iş mantığı |
| `src/services/ticketNotify.js` | Ticket → bildirim hedefleri |
| `src/services/notificationService.js` | DB bildirim + FCM |
| `src/middlewares/validate.js` | Zod (`authSchemas`, `ticketSchemas`) |
| `prisma/schema.prisma` | Şema |
| `prisma.config.mjs` | Prisma 7 datasource URL |
| `DEPLOY.md` | Üretim notları |
| `.github/workflows/backend-ci.yml` | CI |

---

## Flutter / sıradaki iş

- API çağrıları, token saklama, `PATCH /auth/fcm-token` giriş sonrası.
- Yol haritasındaki **yönetici → sakin duyuru** ve **aidat push** bu özet kapsamında değil; ayrı endpoint / tetikleyici gerekir.

---

*Bu dosya, ticket + auth FCM + bildirim + health + CI ile uyumlu son backend durumunu özetler.*

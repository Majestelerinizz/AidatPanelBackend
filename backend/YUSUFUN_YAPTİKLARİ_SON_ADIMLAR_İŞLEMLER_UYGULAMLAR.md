# Yusuf — son adımlar: işlemler ve uygulamalar (backend / ticket)

**Tek sayfada güncel API + env + dosya listesi:** [`GUNCEL_BACKEND_OZET.md`](./GUNCEL_BACKEND_OZET.md) — fiili kod ile uyumlu ana özet.

Bu dosya, **arıza–talep (ticket)** modülü ve doğrudan ilgili backend düzenlemelerinin özeti için tutulur. **Flutter kaynak kodu burada yazılmadı**; aşağıda mobil entegrasyon için kısa not ve “sırada ne var” bölümü var.

---

## 0. Neler yapıldı? (Backend — güncel özet)

Aşağıdaki maddeler bu repoda **fiilen uygulanmış** işlerdir. **Postman + Neon** ile ticket ve `fcmToken` kaydı doğrulanmıştır.

| Alan | Yapılan |
|------|---------|
| **Ticket API** | `POST/GET` talepler, detay, `PATCH` durum, `POST/GET` yorumlar, yönetici listesi (`/manager/tickets`). |
| **Atama** | `PATCH /tickets/:id/assign` — `assignedToUserId` null veya MANAGER uuid; `assignedToUserName`, timeline + `TicketUpdate`. |
| **Alanlar / mantık** | `lastMessage` / `lastMessageAt` durum PATCH ile senkron; `closedAt` yalnız `CLOSED`; `resolvedAt` eklendi (şema + servis + `db push`). |
| **Yetki** | Status/assign: talebin binasının `managerId` = istek yapan. Atanan kişi: herhangi bir MANAGER (bilinçli gevşeklik — §6). |
| **Bildirim (DB)** | Ticket olaylarında `Notification` (`TICKET_UPDATE`): yeni talep, durum, yorum, atama — `ticketNotify.js`. |
| **Bildirim (push)** | `firebase-admin` + `FIREBASE_SERVICE_ACCOUNT_JSON` (opsiyonel); token’ı olan kullanıcılara FCM denemesi — `notificationService.js`. |
| **FCM token API** | `PATCH /api/v1/auth/fcm-token` (Bearer); `authSchemas.updateFcmToken`. |
| **Auth düzeltmesi** | `POST /auth/refresh` için `authSchemas.refreshToken` (`validate.js`) — eksikse refresh kırılıyordu. |
| **Uygulama iskeleti** | `src/app.js` → `buildApp()`; `index.js` sadece dinleme + DB; `GET /api/v1/health` (rate limit öncesi). |
| **Dokümantasyon** | `GUNCEL_BACKEND_OZET.md`, `DEPLOY.md`, `README` linki; `AIDATPANEL.md` üst not (fiili path → GUNCEL); `.env.example` güvenlik + Firebase tek satır ipucu. |
| **CI / test** | `.github/workflows/backend-ci.yml`; `npm test` — health smoke (`supertest`). |
| **Doğrulama (sen)** | Postman: login, ticket akışı, `PATCH fcm-token`; **Neon:** `User.fcmToken` sorgusu sonucu beklenen değer (ör. `test_token_12345`). |

**Bu oturumda bilinçli olarak yapılmayan / sonraya bırakılan:** Flutter ekranları; gerçek cihaz FCM + `.env` içine production Firebase JSON; yönetici→sakin **manuel duyuru** API’si; bildirim listesi `GET` (istenirse ayrı endpoint).

---

## 1. Ticket API (Express + Prisma)

**Ön ek:** `/api/v1` (ör. `http://localhost:2773/api/v1`)

| İşlem | Method | Path | Kim |
|--------|--------|------|-----|
| Talep oluştur | POST | `/tickets` | RESIDENT, MANAGER |
| Kendi taleplerim | GET | `/tickets/my` | RESIDENT, MANAGER |
| Talep detayı | GET | `/tickets/:id` | Yetkili kullanıcı |
| Yönetici listesi | GET | `/manager/tickets` | MANAGER (`?buildingId=` vb.) |
| Durum güncelle | PATCH | `/tickets/:id/status` | MANAGER |
| Atama | PATCH | `/tickets/:id/assign` | MANAGER |
| Yorum ekle | POST | `/tickets/:id/comments` | RESIDENT, MANAGER |
| Yorumları listele | GET | `/tickets/:id/comments` | RESIDENT, MANAGER |
| FCM token kaydet | PATCH | `/auth/fcm-token` | Giriş yapmış (Bearer) |

**Auth:** `Authorization: Bearer <accessToken>` (JWT süresi dolunca yeniden login).

---

## 2. Faz 1 — FCM (push) ve ticket ilişkisi

**Yol haritasındaki “FCM altyapısı” ile backend’de olanlar:**

- **Ticket ile bağlantı:** Sunucuda tetiklenen **push**, şu an **`firebase-admin`** ile yalnızca **ticket bildirim kuralları** çerçevesinde gönderiliyor (yeni talep, durum, yorum, atama). Başka olaylar (aidat hatırlatma, genel duyuru vb.) ayrı iş.
- **Uygulama içi:** Aynı olaylarda `Notification` tablosuna `TICKET_UPDATE` kaydı yazılır (push olmasa bile).
- **Üçlü zincir (push’un gerçekten cihaza gitmesi için):**
  1. Backend `.env`: `FIREBASE_SERVICE_ACCOUNT_JSON` (Firebase Console → proje → hizmet hesabı JSON, tek satır string).
  2. Mobil: Firebase SDK ile alınan FCM token.
  3. Giriş sonrası token’ı API’ye yazma.

**Endpoint — FCM token (Faz 1 token saklama):**

| Method | Path | Auth | Body |
|--------|------|------|------|
| PATCH | `/api/v1/auth/fcm-token` | Bearer | `{ "fcmToken": "<string>" }` veya silmek / çıkış için `{ "fcmToken": null }` |

**Postman:** Login → `accessToken` → `PATCH {{base}}/auth/fcm-token` → JSON body yukarıdaki gibi.

**Faz 1 FCM checklist (pratik):**

| Adım | Açıklama |
|------|----------|
| Firebase projesi | Android/iOS uygulaması projeye ekli |
| Servis hesabı | JSON → `FIREBASE_SERVICE_ACCOUNT_JSON` |
| Mobil token | Flutter `FirebaseMessaging` → token string |
| API | `PATCH /auth/fcm-token` login sonrası çağrılır |
| Doğrulama | Karşı kullanıcıda ticket olayı tetikle (örn. sakin talep açar → yöneticiye push denemesi) |

**Not:** Yol haritası tüm ürün push’larını kapsıyorsa “FCM %100 bitti” demek için aidat/duyuru gibi ek tetikleyiciler gerekir; **ticket + token endpoint + Admin SDK** Faz 1 çekirdeğini doldurur.

**Teknik not:** `POST /api/v1/auth/refresh` için `authSchemas.refreshToken` Zod şeması `validate.js` içinde tanımlı olmalıdır (aksi halde refresh patlar).

---

## 3. Davranış düzeltmeleri (ticket servisi)

- **`lastMessage` / `lastMessageAt`:** Durum PATCH’lendiğinde artık sistem mesajı (`Durum güncellendi: …`) ile güncellenir; sadece kullanıcı yorumunda kalmıyor.
- **`closedAt`:** Yalnızca status **`CLOSED`** iken doldurulur. `OPEN` / `IN_PROGRESS` / `RESOLVED` iken `null`.
- **`resolvedAt`:** Şemaya eklendi. **`RESOLVED`** iken set, `OPEN` / `IN_PROGRESS` ile sıfırlanır; **`CLOSED`** geçişinde önceki çözülme tarihi korunur (yoksa `null` kalır).
- **`assignedToUserName`:** Response’ta `assignedTo` join ile dönülür.

---

## 4. Atama endpoint’i (`PATCH .../assign`)

- Body: `{ "assignedToUserId": "<uuid>" }` veya `{ "assignedToUserId": null }` (atama kaldırma).
- Atanan kullanıcı **var olmalı** ve rolü **`MANAGER`** olmalı (RESIDENT atanamaz).
- **İşlemi yapan:** Talebin `apartment → building` zincirindeki binanın **`Building.managerId`** değeri, istek yapan kullanıcı ile eşleşmeli (status PATCH ile aynı sahiplik kuralı).
- `TicketUpdate` + `lastMessage` / `lastMessageAt` güncellenir (`Atandı: …` / `Atama kaldırıldı.`).

---

## 5. Yönetici ↔ bina: proje yapısı doğru mu?

**Evet — veri modeli bina merkezlidir ve yöneticiler binaya bağlıdır.**

- Her **`Building`** kaydında bir **`managerId`** vardır (o binanın sorumlu yöneticisi).
- **`User`** (MANAGER) tarafında **`managedBuildings`** ile bir yönetici **birden fazla binayı** yönetebilir.
- Bir **ticket**, bir **daire**ye bağlıdır; daire bir **binaya** bağlıdır. Yetki kontrolleri bu zincir üzerinden yapılır.

**Kim ne yapabilir?**

- **`PATCH /tickets/:id/status`** ve **`PATCH /tickets/:id/assign`** (ve ilgili yönetici listesi mantığı): İstek, **o ticket’ın binasının `managerId`**’si olan kullanıcıdan gelmelidir. Başka bir binanın yöneticisi bu işlemleri **o ticket için** yapamaz.

Yani “her manager kendi binasındaki işlere bağlı” ifadesi **bu yetkilendirme için doğrudur**: işlem yapan, o talebin bağlı olduğu binanın atanmış yöneticisidir.

---

## 6. Atama hedefi: bilinçli gevşeklik

**İşlemi başlatan** zaten o binanın yöneticisi olmak zorunda (yukarıda).

**Atanan kişi (`assignedToUserId`)** için kurallar şu an daha geniştir:

- Sistemde var olan ve rolü **`MANAGER`** olan **herhangi bir** kullanıcı atanabilir.
- Atanan kişinin **o binayı `managedBuildings` ile yönetmesi zorunlu değildir** (ör. başka bir sitedeki yönetici teknik olarak atanabilir).

Bu, kasıtlı bir MVP seçimi olabilir; iş kuralı “atanan da mutlaka bu binanın yöneticilerinden biri olsun” ise ileride serviste ek kontrol eklenebilir (ör. `assignee` için `building.id === ticket.apartment.buildingId` ve `assignee.id === building.managerId` veya çoklu yönetici modeli genişletilirse buna göre).

---

## 7. Teknik notlar

- **Express 5:** `req.query` salt okunur; doğrulanmış sorgu `req.validated.query`’de.
- **Prisma 7:** Bağlantı `prisma.config.mjs` / `DATABASE_URL`; şema değişince `npx prisma generate` ve gerekiyorsa `npx prisma db push` (veya migrate).
- **`AIDATPANEL.md`:** Ürün taslakları; fiili path’ler için **`GUNCEL_BACKEND_OZET.md`** kullan.

---

## 8. Postman ile doğrulama akışı (referans)

1. Login → `accessToken` environment’a yaz.
2. `GET /tickets/my` ve `GET /manager/tickets?buildingId=...`
3. `GET /tickets/:id`
4. `PATCH /tickets/:id/status` (`open`, `inProgress`, `resolved`, `closed`)
5. `POST` / `GET` `.../comments`
6. Ek kontroller: `resolvedAt` / `closedAt`; tekrar `inProgress` ile sıfırlama.
7. İki MANAGER varsa: `PATCH .../assign` ve `assignedToUserId: null`.
8. (Opsiyonel) Push: `.env` içinde `FIREBASE_SERVICE_ACCOUNT_JSON`; hedef kullanıcıda `PATCH /auth/fcm-token` (gerçek FCM token); karşı rolden ticket olayı tetikle.

---

## 9. Sırada ne var? Kalan tek şey Flutter mı?

**Ticket modülü için kullanıcı arayüzü tarafında ana eksik parça:** Evet, **Flutter uygulamasının bu API’lere bağlanması** (liste, detay, yorum, yönetici aksiyonları, token saklama / yenileme stratejisi).

**Buna ek olarak tam ürün / operasyon (backend tarafında yapılanlar — 2026):**

- **Uygulama içi bildirim:** Ticket olaylarında `Notification` kaydı oluşturulur (`type: TICKET_UPDATE`). Olaylar: yeni talep (yöneticiye), durum değişikliği (oluşturan + atanmış yönetici), yorum (karşı taraf), atama (atanan yöneticiye).
- **Push (FCM):** `FIREBASE_SERVICE_ACCOUNT_JSON` tanımlıysa aynı kullanıcılara `firebase-admin` ile çoklu gönderim dener; yoksa yalnızca DB bildirimi yazar. **Token kaydı ve Faz 1 açıklaması:** **§2**.
- **Health:** `GET /api/v1/health` — rate limit dışında (probe için).
- **CI:** `.github/workflows/backend-ci.yml` — `prisma validate` + `npm test`.
- **Dağıtım notları:** `backend/DEPLOY.md`.
- **Test:** `npm test` — şu an smoke: health endpoint (`supertest`). İleride DB ile entegrasyon testi eklenebilir.

**Hâlâ manuel / platform işleri:** Canlı ortamda secrets, CORS origin listesi, izleme, yedek politikası, istenirse Docker imajı.

**Özet:** Ticket backend + bildirim altyapısının ilk sürümü hazır; **Flutter** hâlâ ana istemci entegrasyonu; prod operasyon detayları deploy dokümanına ve hosting’e bağlı.

---

## 10. Bildirim özeti (teknik)

| Olay | Kimler |
|------|--------|
| Yeni talep | Bina `managerId` (oluşturan yönetici değilse) |
| Durum PATCH | Talep sahibi + `assignedToUserId` (işlemi yapan hariç) |
| Yorum | Yönetici yazdıysa: sakin (+ atanmış yönetici, yazan hariç). Sakin yazdıysa: bina yöneticisi |
| Atama | Yeni `assignedToUserId` (işlemi yapan hariç) |

---

## 11. Mobil için kısa not (implementasyon yapılmadı)

- Aynı JSON alanları ve Bearer token kullanılacak.
- Liste ekranında “son satır” için `lastMessage` (durum PATCH sonrası artık sistem mesajıyla uyumlu) yeterli olabilir; gerekirse `GET .../comments` ile desteklenir.
- Giriş sonrası **`PATCH /api/v1/auth/fcm-token`** ile FCM token gönderme veya **`POST /auth/refresh`** ile JWT yenileme (bkz. **§2**).

---

## 12. Firebase / FCM — bugün netleştirdiğimiz noktalar

- **Ticket ile ilişki:** Push gönderimi şu an **ticket bildirim kuralları** üzerinden tetiklenir; yol haritasındaki “genel FCM ürünü” (aidat hatırlatma, yönetici duyurusu vb.) **aynı şey değildir** — onlar ayrı tetikleyici ister.
- **İki kanal:** (1) Her zaman **PostgreSQL `Notification`** kaydı yazılır. (2) `FIREBASE_SERVICE_ACCOUNT_JSON` **ve** hedefte geçerli **`User.fcmToken`** varsa **FCM** denenir; yoksa sadece (1) çalışır — bu bir hata değil.
- **Bugün doğrulanan:** `PATCH /auth/fcm-token` → API **200** → Neon **`User.fcmToken`** güncelleniyor (örnek: `test_token_12345` ile uçtan uca test).
- **Gerçek push için:** Firebase Console → hizmet hesabı JSON → `.env` → sunucu restart → cihazdan **gerçek** FCM token → aynı `PATCH` → karşı rolden ticket olayı (örn. sakin açar, yöneticiye gider).
- **Güvenlik:** `.env` / connection string / JWT’yi **chat veya ekran görüntüsüyle paylaşma**; sızdıysa Neon şifresi + secret rotate.
- **Teknik not:** Windows’ta JSON’u `.env` tek satırına indirgemek için `.env.example` içindeki `node -e` örneğine bakılabilir.

---

## 13. Gün sonu — ticket backend (bu faz)

- **Sonuç:** Arıza/talep **backend MVP** bu oturumda **kapatılabilir** sayılır; eksik hissedilen parça büyük ölçüde **mobil bağlantı** ve isteğe bağlı **Firebase canlı push** tamamlamasıdır.
- **Referans tek dosya:** [`GUNCEL_BACKEND_OZET.md`](./GUNCEL_BACKEND_OZET.md)
- **Sonraki mantıklı adımlar:** Flutter ticket ekranları + giriş sonrası `fcm-token`; sonra istenirse prod deploy (`DEPLOY.md`) ve gerçek FCM.

---

*Son güncelleme (2026-05-16): §0 “Neler yapıldı”, §12–13 Firebase/gün sonu; `GUNCEL_BACKEND_OZET.md` referansı.*
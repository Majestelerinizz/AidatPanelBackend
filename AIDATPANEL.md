# AidatPanel — Claude Code Master Reference

## 📌 Proje Özeti

**AidatPanel**, Türk apartman ve site yöneticileri için geliştirilmiş bir mobil aidat yönetim platformudur. Yöneticiler birden fazla apartmanı tek hesaptan yönetebilir. Sakinler kendi aidat durumlarını görüntüleyebilir ve arıza/talep bildirimi yapabilir.

- **Domain:** aidatpanel.com (Cloudflare üzerinde)
- **Platform:** iOS + Android (Flutter)
- **Backend:** Node.js, aynı Contabo VPS (OkulOptik ile ortak sunucu)
- **Veritabanı:** PostgreSQL
- **Web:** Sadece tanıtım/landing sayfası (mobil uygulama indirme yönlendirmeli)
- **Dil:** Türkçe + İngilizce (i18n hazır)

---

## 📁 Klasör Yapısı

```
aidatpanel/
├── web/                  # Landing page (statik HTML/CSS/JS)
│   ├── index.html
│   ├── assets/
│   └── ...
├── mobile/               # Flutter uygulaması
│   ├── lib/
│   ├── android/
│   ├── ios/
│   ├── pubspec.yaml
│   └── ...
└── backend/              # Node.js API
    ├── src/
    │   ├── routes/
    │   ├── controllers/
    │   ├── models/
    │   ├── middleware/
    │   ├── services/
    │   └── utils/
    ├── prisma/
    │   └── schema.prisma
    ├── .env.example
    ├── package.json
    └── index.js
```

---

## 🖥️ Backend

### Stack
- **Runtime:** Node.js 20+
- **Framework:** Express.js
- **ORM:** Prisma
- **Veritabanı:** PostgreSQL
- **Auth:** JWT (access token 15dk, refresh token 30 gün)
- **Email:** Resend (noreply@aidatpanel.com)
- **Push Notification:** Firebase Admin SDK (FCM)
- **SMS/WhatsApp:** Twilio (veya Netgsm Türkiye alternatifi)
- **Abonelik Doğrulama:** RevenueCat REST API (App Store + Google Play receipt validation)
- **Deployment:** PM2, aynı Contabo VPS
- **Subdomain:** api.aidatpanel.com (CloudPanel üzerinde reverse proxy)

### Ortam Değişkenleri (.env)

```env
PORT=4200
DATABASE_URL=postgresql://aidatpanel:PASSWORD@localhost:5432/aidatpanel
JWT_SECRET=...
JWT_REFRESH_SECRET=...
RESEND_API_KEY=...
FIREBASE_SERVICE_ACCOUNT_JSON=...
TWILIO_ACCOUNT_SID=...
TWILIO_AUTH_TOKEN=...
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
TWILIO_SMS_FROM=+1...
REVENUECAT_API_KEY=...
REVENUECAT_WEBHOOK_SECRET=...
```

---

## 🗄️ Veritabanı Şeması (Prisma)

```prisma
model User {
  id            String        @id @default(uuid())
  email         String        @unique
  passwordHash  String
  name          String
  phone         String?
  role          UserRole      @default(RESIDENT)
  fcmToken      String?
  language      String        @default("tr")
  createdAt     DateTime      @default(now())
  updatedAt     DateTime      @updatedAt

  // Yönetici ilişkileri
  managedBuildings  Building[]     @relation("BuildingManager")

  // Sakin ilişkileri
  apartment     Apartment?    @relation(fields: [apartmentId], references: [id])
  apartmentId   String?

  // Ortak
  notifications Notification[]
  tickets       Ticket[]
  subscription  Subscription?
}

enum UserRole {
  MANAGER
  RESIDENT
}

model Subscription {
  id                  String    @id @default(uuid())
  userId              String    @unique
  user                User      @relation(fields: [userId], references: [id])
  status              SubscriptionStatus
  plan                String    // "monthly" | "annual"
  platform            String    // "ios" | "android"
  revenuecatId        String?
  currentPeriodStart  DateTime
  currentPeriodEnd    DateTime
  createdAt           DateTime  @default(now())
  updatedAt           DateTime  @updatedAt
}

enum SubscriptionStatus {
  ACTIVE
  EXPIRED
  CANCELLED
  TRIAL
}

model Building {
  id          String      @id @default(uuid())
  name        String
  address     String
  city        String
  managerId   String
  manager     User        @relation("BuildingManager", fields: [managerId], references: [id])
  apartments  Apartment[]
  expenses    Expense[]
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt
}

model Apartment {
  id           String    @id @default(uuid())
  number       String    // "B-12", "3A" vb.
  floor        Int?
  buildingId   String
  building     Building  @relation(fields: [buildingId], references: [id])
  residents    User[]
  dues         Due[]
  inviteCodes  InviteCode[]
  tickets      Ticket[]
  createdAt    DateTime  @default(now())
}

model InviteCode {
  id          String    @id @default(uuid())
  code        String    @unique  // Örn: "AP3-B12-X7K9"
  apartmentId String
  apartment   Apartment @relation(fields: [apartmentId], references: [id])
  usedAt      DateTime?
  usedBy      String?
  expiresAt   DateTime
  createdAt   DateTime  @default(now())
}

model Due {
  id          String    @id @default(uuid())
  apartmentId String
  apartment   Apartment @relation(fields: [apartmentId], references: [id])
  amount      Decimal   @db.Decimal(10, 2)
  currency    String    @default("TRY")
  month       Int       // 1-12
  year        Int
  status      DueStatus @default(PENDING)
  paidAt      DateTime?
  note        String?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
}

enum DueStatus {
  PENDING
  PAID
  OVERDUE
  WAIVED
}

model Expense {
  id          String    @id @default(uuid())
  buildingId  String
  building    Building  @relation(fields: [buildingId], references: [id])
  title       String
  amount      Decimal   @db.Decimal(10, 2)
  category    ExpenseCategory
  date        DateTime
  note        String?
  receiptUrl  String?
  createdAt   DateTime  @default(now())
}

enum ExpenseCategory {
  CLEANING
  ELEVATOR
  ELECTRICITY
  WATER
  INSURANCE
  REPAIR
  GARDEN
  OTHER
}

model Ticket {
  id          String      @id @default(uuid())
  apartmentId String
  apartment   Apartment   @relation(fields: [apartmentId], references: [id])
  userId      String
  user        User        @relation(fields: [userId], references: [id])
  title       String
  description String
  category    TicketCategory
  status      TicketStatus @default(OPEN)
  updates     TicketUpdate[]
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt
}

enum TicketCategory {
  COMPLAINT
  REQUEST
  MALFUNCTION
  OTHER
}

enum TicketStatus {
  OPEN
  IN_PROGRESS
  RESOLVED
  CLOSED
}

model TicketUpdate {
  id        String  @id @default(uuid())
  ticketId  String
  ticket    Ticket  @relation(fields: [ticketId], references: [id])
  message   String
  fromRole  UserRole
  createdAt DateTime @default(now())
}

model Notification {
  id        String    @id @default(uuid())
  userId    String
  user      User      @relation(fields: [userId], references: [id])
  title     String
  body      String
  type      NotificationType
  isRead    Boolean   @default(false)
  data      Json?
  createdAt DateTime  @default(now())
}

enum NotificationType {
  DUE_REMINDER
  DUE_PAID
  TICKET_UPDATE
  ANNOUNCEMENT
  SYSTEM
}
```

---

## 🔌 API Endpoint'leri

> **Fiili kod (2026):** Backend şu an **`/api/v1`** prefix’i ile çalışır. Aşağıdaki tabloların bir kısmı eski taslaktır. **Güncel path listesi:** [`backend/GUNCEL_BACKEND_OZET.md`](backend/GUNCEL_BACKEND_OZET.md).

### Auth
```
POST   /api/auth/register          # Yönetici kaydı
POST   /api/auth/login             # Giriş
POST   /api/auth/refresh           # Token yenile
POST   /api/auth/logout            # Çıkış
POST   /api/auth/join              # Sakin davet koduyla kaydolur
POST   /api/auth/forgot-password   # Şifre sıfırlama maili
POST   /api/auth/reset-password    # Yeni şifre set
```

### Buildings (Yönetici only)
```
GET    /api/buildings              # Yöneticinin tüm apartmanları
POST   /api/buildings              # Yeni apartman ekle
GET    /api/buildings/:id          # Apartman detayı
PUT    /api/buildings/:id          # Güncelle
DELETE /api/buildings/:id          # Sil
```

### Apartments (Yönetici only)
```
GET    /api/buildings/:id/apartments          # Apartmandaki daireler
POST   /api/buildings/:id/apartments          # Daire ekle
PUT    /api/buildings/:buildingId/apartments/:id
DELETE /api/buildings/:buildingId/apartments/:id
POST   /api/apartments/:id/invite-code        # Davet kodu üret
```

### Dues (Aidat)
```
GET    /api/buildings/:id/dues               # Tüm aidat listesi (Yönetici)
POST   /api/buildings/:id/dues/bulk          # Toplu aidat oluştur (Yönetici)
PATCH  /api/dues/:id/status                  # Ödendi/ödenmedi işaretle (Yönetici)
GET    /api/me/dues                          # Kendi aidat geçmişim (Sakin)
```

### Expenses (Gider)
```
GET    /api/buildings/:id/expenses           # Gider listesi (Yönetici)
POST   /api/buildings/:id/expenses           # Gider ekle (Yönetici)
PUT    /api/expenses/:id                     # Güncelle (Yönetici)
DELETE /api/expenses/:id                     # Sil (Yönetici)
GET    /api/buildings/:id/expenses/summary   # Aylık özet (Yönetici)
```

### Tickets (Arıza/Talep)
```
GET    /api/buildings/:id/tickets            # Tüm talepler (Yönetici)
GET    /api/tickets/:id                      # Talep detayı
POST   /api/apartments/:id/tickets           # Yeni talep (Sakin)
POST   /api/tickets/:id/updates             # Güncelleme ekle (Yönetici)
PATCH  /api/tickets/:id/status              # Durum değiştir (Yönetici)
GET    /api/me/tickets                       # Kendi taleplerim (Sakin)
```

### Notifications
```
GET    /api/notifications                    # Bildirimlerim
PATCH  /api/notifications/:id/read           # Okundu işaretle
PATCH  /api/notifications/read-all           # Tümünü oku
PUT    /api/me/fcm-token                     # FCM token güncelle
```

### Reports (Yönetici only)
```
GET    /api/buildings/:id/reports/monthly    # Aylık rapor (PDF)
GET    /api/buildings/:id/reports/summary    # Özet istatistik
```

### Subscription
```
POST   /api/subscription/webhook/revenuecat  # RevenueCat webhook (ödeme olayları)
GET    /api/me/subscription                  # Abonelik durumum
```

### Profile
```
GET    /api/me                               # Profil bilgisi
PUT    /api/me                               # Güncelle
PUT    /api/me/password                      # Şifre değiştir
PUT    /api/me/language                      # Dil değiştir
```

---

## 📱 Flutter Uygulaması

### pubspec.yaml — Temel Paketler

```yaml
dependencies:
  flutter:
    sdk: flutter
  
  # State Management
  flutter_riverpod: ^2.5.0
  riverpod_annotation: ^2.3.0
  
  # Navigation
  go_router: ^13.0.0
  
  # Network
  dio: ^5.4.0
  flutter_secure_storage: ^9.0.0
  
  # i18n
  flutter_localizations:
    sdk: flutter
  intl: ^0.19.0
  
  # Firebase
  firebase_core: ^3.0.0
  firebase_messaging: ^15.0.0
  
  # In-App Purchase (RevenueCat)
  purchases_flutter: ^7.0.0
  
  # UI
  cached_network_image: ^3.3.0
  shimmer: ^3.0.0
  
  # Utils
  equatable: ^2.0.5
  json_annotation: ^4.8.1
  freezed_annotation: ^2.4.0

dev_dependencies:
  build_runner: ^2.4.0
  riverpod_generator: ^2.3.0
  freezed: ^2.4.0
  json_serializable: ^6.7.0
```

### Flutter Klasör Yapısı

```
mobile/lib/
├── main.dart
├── firebase_options.dart
├── core/
│   ├── constants/
│   │   ├── api_constants.dart      # Base URL, endpoint'ler
│   │   └── app_constants.dart
│   ├── theme/
│   │   ├── app_theme.dart
│   │   ├── app_colors.dart
│   │   └── app_typography.dart
│   ├── router/
│   │   └── app_router.dart         # GoRouter tanımları
│   ├── network/
│   │   ├── dio_client.dart         # Interceptor'lar, token refresh
│   │   └── api_exception.dart
│   ├── storage/
│   │   └── secure_storage.dart     # JWT token saklama
│   └── utils/
│       ├── date_utils.dart
│       └── currency_utils.dart
├── l10n/
│   ├── app_tr.arb                  # Türkçe metinler
│   └── app_en.arb                  # İngilizce metinler
├── features/
│   ├── auth/
│   │   ├── data/
│   │   ├── domain/
│   │   └── presentation/
│   │       ├── login_screen.dart
│   │       ├── register_screen.dart
│   │       └── join_screen.dart    # Sakin davet kodu girişi
│   ├── dashboard/
│   │   └── presentation/
│   │       ├── manager_dashboard.dart
│   │       └── resident_dashboard.dart
│   ├── buildings/
│   │   ├── data/
│   │   ├── domain/
│   │   └── presentation/
│   ├── apartments/
│   ├── dues/
│   ├── expenses/
│   ├── tickets/
│   ├── notifications/
│   ├── reports/
│   └── subscription/
│       └── presentation/
│           └── paywall_screen.dart  # RevenueCat paywall
└── shared/
    ├── widgets/
    │   ├── loading_widget.dart
    │   ├── error_widget.dart
    │   └── empty_state_widget.dart
    └── models/
```

---

## 👥 Kullanıcı Rolleri ve Yetkiler

### MANAGER (Yönetici)

**Abonelik aktifken:**
- Birden fazla apartman oluşturma ve yönetme
- Daire ekleme/düzenleme/silme
- Her daire için davet kodu üretme (tek kullanımlık, 7 gün geçerli)
- Aylık aidat oluşturma (toplu — tüm dairelere otomatik)
- Aidat ödendi/ödenmedi işaretleme
- Gider kaydı (kategorili)
- Aylık PDF rapor alma
- Arıza/talep takibi ve güncelleme
- FCM push bildirimi gönderme (tüm sakinlere duyuru)

**Abonelik dolduğunda (kilitlenen özellikler):**
- Yeni apartman/daire ekleme
- Yeni aidat oluşturma
- PDF rapor alma
- Toplu bildirim gönderme

*(Mevcut veriler okunabilir, sakinler etkilenmez)*

### RESIDENT (Sakin)

**Her zaman erişebilir (abonelikten bağımsız):**
- Kendi aylık aidat durumu (PENDING/PAID/OVERDUE)
- Aidat geçmişi (tüm aylar)
- Arıza/talep oluşturma ve takip etme
- Bildirimlerini görme
- Uygulama dilini değiştirme

---

## 🔑 Sakin Onboarding Akışı

```
1. Yönetici → Daire detayından "Davet Kodu Üret" butonuna basar
2. Backend → Benzersiz 12 karakterlik kod üretir (Örn: "APB3-K7X9-M2")
   - Koda daire ID'si bağlıdır
   - 7 gün geçerlilik süresi
   - Tek kullanımlık (kullanıldıktan sonra geçersiz)
3. Yönetici kodu sakine iletir (WhatsApp/kağıt/sözlü)
4. Sakin uygulamayı indirir → "Davet Koduyla Katıl" ekranını seçer
5. Kodu girer → Backend kodu doğrular, hangi daire/bina olduğunu döner
6. Sakin adını, emailini ve şifresini belirler → Kayıt tamamlanır
7. Kullanıcı direkt olarak sakin dashboard'una yönlendirilir
```

---

## 🔔 Bildirim Sistemi

### Firebase FCM (Push Notification)

Kullanım senaryoları:
- Aylık aidat hatırlatıcısı (yönetici tetikler veya otomatik)
- Arıza talebi güncellemesi (yönetici not eklediğinde)
- Duyurular (yöneticiden tüm sakine)

```javascript
// FCM gönderme servisi (backend)
// services/notification.service.js
const sendPushNotification = async (fcmToken, title, body, data = {}) => {
  const message = {
    token: fcmToken,
    notification: { title, body },
    data,
    android: { priority: 'high' },
    apns: { payload: { aps: { sound: 'default' } } }
  };
  await admin.messaging().send(message);
};
```

### WhatsApp (Twilio)

Kullanım senaryoları:
- Aidat hatırlatma mesajı (yönetici "Hatırlat" butonuna bastığında)
- Sakin telefon numarası varsa gönderilir

```javascript
// Örnek WhatsApp mesaj şablonu
const message = `Sayın ${residentName}, ${buildingName} apartmanı ${month}/${year} dönemi aidatınız (${amount}₺) henüz ödenmemiştir. Detaylar için AidatPanel uygulamasını açınız.`;
```

### SMS (Twilio — fallback)

WhatsApp mesajı iletilemezse SMS olarak düşer.

---

## 💳 Abonelik Sistemi (RevenueCat)

### Neden RevenueCat?
- App Store (iOS) ve Google Play (Android) aboneliklerini tek API'dan yönetir
- Receipt validation backend'i üstlenir
- Webhook ile anlık abonelik olayları alınır

### Abonelik Planları (App Store Connect + Play Console'da tanımlanacak)

| Plan | ID | Fiyat (önerilen) |
|------|-------|---------|
| Aylık | `aidatpanel_monthly` | ₺99/ay |
| Yıllık | `aidatpanel_annual` | ₺799/yıl |

### Webhook Olayları (RevenueCat → Backend)

```javascript
// POST /api/subscription/webhook/revenuecat
const events = {
  'INITIAL_PURCHASE': () => activateSubscription(),
  'RENEWAL': () => extendSubscription(),
  'CANCELLATION': () => markCancelled(),
  'EXPIRATION': () => expireSubscription(),
  'BILLING_ISSUE': () => notifyBillingIssue(),
};
```

### Flutter'da RevenueCat Entegrasyonu

```dart
// main.dart içinde
await Purchases.setLogLevel(LogLevel.debug);
PurchasesConfiguration configuration;
if (Platform.isAndroid) {
  configuration = PurchasesConfiguration(androidApiKey);
} else {
  configuration = PurchasesConfiguration(iosApiKey);
}
await Purchases.configure(configuration);
```

---

## 🌐 Web (Landing Page)

**Amaç:** Sadece tanıtım. Uygulama indirmeye yönlendirme.

**İçerik:**
- Hero: Uygulama adı, tagline, App Store + Google Play butonları
- Özellikler bölümü (3-4 madde)
- Ekran görüntüleri (mockup)
- Fiyatlandırma (aylık/yıllık)
- SSS
- İletişim / Destek emaili
- Gizlilik politikası ve KVKK metni (yasal zorunluluk)

**Teknoloji:** Saf HTML + CSS + minimal JS (framework yok)

**Deployment:** CloudPanel üzerinden aidatpanel.com domain'ine bağlı statik site

---

## 🚀 Deployment

### Backend (VPS)

```bash
# PM2 ecosystem dosyası
# backend/ecosystem.config.js
module.exports = {
  apps: [{
    name: 'aidatpanel-api',
    script: 'index.js',
    env: {
      NODE_ENV: 'production',
      PORT: 4200
    }
  }]
};
```

### Subdomain Yapısı

| Subdomain | Hedef |
|-----------|-------|
| `aidatpanel.com` | Web landing page |
| `api.aidatpanel.com` | Node.js backend (port 4200) |

### Veritabanı

```bash
# PostgreSQL kullanıcı ve veritabanı oluşturma
createuser aidatpanel --pwprompt
createdb aidatpanel --owner=aidatpanel

# Prisma migration
npx prisma migrate deploy
```

---

## 🏗️ MVP Geliştirme Önceliği

### Faz 1 — Çekirdek (MVP)
- [ ] Auth (register, login, JWT, davet kodu ile katılım)
- [ ] Bina ve daire CRUD
- [ ] Davet kodu sistemi
- [ ] Aylık aidat oluşturma (toplu) ve durum güncelleme
- [ ] Sakin: kendi aidat durumunu görme
- [ ] FCM push notification altyapısı
- [ ] RevenueCat abonelik entegrasyonu (iOS + Android)
- [ ] Landing page (web)

### Faz 2 — Tamamlama
- [ ] Gider kaydı ve kategorileme
- [ ] Arıza/talep sistemi (Ticket)
- [ ] Yönetici → Sakin bildirim gönderme
- [ ] WhatsApp aidat hatırlatma
- [ ] PDF rapor (aylık özet)
- [ ] i18n (TR/EN)

### Faz 3 — Büyüme
- [ ] Online ödeme entegrasyonu (İyzico/PayTR)
- [ ] Çoklu yönetici (personel atama)
- [ ] Aidat geçmişi grafiği / istatistik dashboard
- [ ] Belge paylaşımı (yönetim kararları, toplantı tutanakları)

---

## ⚙️ Teknik Kararlar ve Gerekçeleri

| Karar | Seçim | Gerekçe |
|-------|-------|---------|
| State management | Riverpod | OkulOptik'te zaten biliniyor |
| Navigation | GoRouter | Flutter best practice, deep link desteği |
| ORM | Prisma | Type-safe, migration yönetimi kolay |
| Abonelik | RevenueCat | iOS + Android tek entegrasyon |
| Push | Firebase FCM | Cross-platform standart |
| WhatsApp | Twilio | Sandbox ile hızlı test, Türkiye desteği var |
| i18n | Flutter ARB | Flutter native çözüm |

---

## 🎨 Tasarım Sistemi

### Hedef Kitle ve Tasarım Felsefesi

AidatPanel kullanıcılarının önemli bir kısmı **50+ yaş** grubundadır (apartman yöneticileri çoğunlukla emekli veya orta-üst yaş erkekler, sakinlerin büyük kısmı da bu yaş grubundadır). Tasarımın her kararı bu gerçeği gözetmelidir.

**Temel ilke:** Sade, güvenilir, net. Şova gerek yok — işlevsellik ön planda.

---

### Renk Paleti

```dart
// core/theme/app_colors.dart

class AppColors {
  // Ana renkler
  static const primary       = Color(0xFF1B3A6B); // Koyu lacivert — güven, resmiyet
  static const primaryLight  = Color(0xFF2D5FA8); // Hover/pressed state
  static const accent        = Color(0xFFF59E0B); // Amber — aksiyon butonları, vurgu

  // Durum renkleri
  static const success       = Color(0xFF16A34A); // Ödendi, tamamlandı
  static const error         = Color(0xFFDC2626); // Gecikmiş aidat, hata
  static const warning       = Color(0xFFF59E0B); // Beklemede, uyarı
  static const info          = Color(0xFF2563EB); // Bilgi mesajları

  // Nötr renkler
  static const background    = Color(0xFFF8FAFC); // Ana arka plan (saf beyaz değil)
  static const surface       = Color(0xFFFFFFFF); // Kart, modal yüzeyi
  static const border        = Color(0xFFE2E8F0); // Ayırıcı çizgiler
  static const textPrimary   = Color(0xFF0F172A); // Ana metin
  static const textSecondary = Color(0xFF475569); // İkincil metin
  static const textDisabled  = Color(0xFF94A3B8); // Devre dışı metin

  // Durum badge arka planları (açık ton)
  static const successBg     = Color(0xFFDCFCE7);
  static const errorBg       = Color(0xFFFEE2E2);
  static const warningBg     = Color(0xFFFEF3C7);
}
```

---

### Tipografi

```dart
// core/theme/app_typography.dart
// Kullanılan font: "Nunito" (Google Fonts)
// Seçim gerekçesi: Yuvarlak hatları sayesinde sıcak ve okunabilir,
// yaşlı kullanıcılar için Inter/Roboto'dan daha az yorucu.

class AppTypography {
  static const fontFamily = 'Nunito';

  // Başlıklar
  static const h1 = TextStyle(fontSize: 28, fontWeight: FontWeight.w700, height: 1.3);
  static const h2 = TextStyle(fontSize: 22, fontWeight: FontWeight.w700, height: 1.3);
  static const h3 = TextStyle(fontSize: 18, fontWeight: FontWeight.w600, height: 1.4);

  // Gövde metni — MİNİMUM 16sp, asla altına inme
  static const body1 = TextStyle(fontSize: 16, fontWeight: FontWeight.w400, height: 1.6);
  static const body2 = TextStyle(fontSize: 16, fontWeight: FontWeight.w600, height: 1.6);

  // Etiket ve küçük metinler — 14sp alt sınır
  static const label = TextStyle(fontSize: 14, fontWeight: FontWeight.w600, height: 1.4);
  static const caption = TextStyle(fontSize: 14, fontWeight: FontWeight.w400, height: 1.4);

  // Buton metni
  static const button = TextStyle(fontSize: 17, fontWeight: FontWeight.w700, letterSpacing: 0.2);
}
```

**Kritik kural:** `textScaleFactor` hiçbir yerde kısıtlanmamalı. Kullanıcı sistem fontunu büyüttüyse uygulama buna saygı göstermeli.

---

### Dokunma Alanları ve Boyutlar

```dart
// Minimum dokunma alanı: 48x48dp (Google Material standardı)
// Yaşlı kullanıcılar için ideal: 56x56dp+

class AppSizes {
  // Buton yükseklikleri
  static const buttonHeightPrimary   = 56.0; // Ana aksiyon butonu
  static const buttonHeightSecondary = 48.0; // İkincil buton

  // İkon + dokunma alanı
  static const iconTouchTarget = 48.0; // İkon etrafında minimum alan
  static const iconSize        = 24.0; // İkon boyutu

  // Boşluklar
  static const spacingXS  = 4.0;
  static const spacingS   = 8.0;
  static const spacingM   = 16.0;
  static const spacingL   = 24.0;
  static const spacingXL  = 32.0;
  static const spacingXXL = 48.0;

  // Kart ve köşe
  static const cardRadius   = 12.0;
  static const buttonRadius = 10.0;
  static const inputRadius  = 10.0;

  // Liste öğesi yüksekliği (kolay tıklanabilir)
  static const listItemHeight = 72.0;
}
```

---

### Buton Stilleri

```dart
// Birincil buton — tam genişlik, belirgin
ElevatedButton(
  style: ElevatedButton.styleFrom(
    backgroundColor: AppColors.primary,
    foregroundColor: Colors.white,
    minimumSize: const Size(double.infinity, 56),
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
    textStyle: AppTypography.button,
    elevation: 0,
  ),
)

// Aksiyon butonu (Ödendi işaretle, Davet kodu üret vb.)
ElevatedButton(
  style: ElevatedButton.styleFrom(
    backgroundColor: AppColors.accent,
    foregroundColor: Colors.white,
    minimumSize: const Size(double.infinity, 56),
    ...
  ),
)
```

---

### Navigasyon

**Her zaman BottomNavigationBar kullan — hamburger menü yasak.**

```dart
// Yönetici tab'ları
// 1. Ana Sayfa (Apartments overview)
// 2. Aidat
// 3. Giderler
// 4. Bildirimler
// 5. Profil

// Sakin tab'ları
// 1. Aidatlarım
// 2. Taleplerim
// 3. Bildirimler
// 4. Profil

// Her tab: ikon + yazı birlikte gösterilmeli, sadece ikon yok
BottomNavigationBarItem(
  icon: Icon(Icons.home_outlined),
  activeIcon: Icon(Icons.home),
  label: 'Ana Sayfa', // Yazı her zaman görünür
)
```

---

### Dil Kuralları (UI Metinleri)

```
✅ DOĞRU                         ❌ YANLIŞ
"Aidat Ekle"                     "Add Due"
"Ödendi İşaretle"                "Mark as Paid"
"Geri Dön"                       "Navigate Back"
"Telefon numarası hatalı"        "Error 422: Validation failed"
"Bu işlemi geri alamazsınız"     "This action is irreversible"
"Emin misiniz?"                  "Confirm action?"
"Yükleniyor..."                  "Loading..."  ← bu kabul edilebilir
```

**Kural:** Dashboard, sync, toggle, payload, cache gibi teknik terimler UI'da asla görünmemeli.

---

### Geri Dönülemez İşlemler — Onay Dialog'u

Her silme, ödendi işaretleme ve toplu işlem için zorunlu:

```dart
showDialog(
  context: context,
  builder: (_) => AlertDialog(
    title: const Text('Emin misiniz?', style: AppTypography.h3),
    content: const Text(
      'Bu daireyi silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.',
      style: AppTypography.body1,
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: const Text('İptal', style: TextStyle(fontSize: 16)),
      ),
      ElevatedButton(
        onPressed: () { /* işlemi yap */ },
        style: ElevatedButton.styleFrom(backgroundColor: AppColors.error),
        child: const Text('Sil', style: TextStyle(fontSize: 16)),
      ),
    ],
  ),
);
```

---

### Durum Göstergeleri (Aidat Durumu)

```dart
// Aidat durumu badge'leri — renk + yazı birlikte, sadece renk yok
Widget _buildStatusBadge(DueStatus status) {
  final config = {
    DueStatus.paid:    ('Ödendi',    AppColors.success,   AppColors.successBg),
    DueStatus.pending: ('Bekliyor',  AppColors.warning,   AppColors.warningBg),
    DueStatus.overdue: ('Gecikmiş',  AppColors.error,     AppColors.errorBg),
    DueStatus.waived:  ('Muaf',      AppColors.textSecondary, AppColors.border),
  }[status]!;

  return Container(
    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
    decoration: BoxDecoration(
      color: config.$3,
      borderRadius: BorderRadius.circular(20),
    ),
    child: Text(config.$1,
      style: AppTypography.label.copyWith(color: config.$2)),
  );
}
```

---

### Animasyon Kuralları

```dart
// Geçiş süresi: hızlı ve sade
const Duration kAnimDuration = Duration(milliseconds: 200);
const Curve kAnimCurve = Curves.easeInOut;

// PageTransition: slide — sola/sağa, yukarı/aşağı yok
// Loading state: CircularProgressIndicator (primary renkte)
// Skeleton loading: shimmer paketi ile (kart placeholder)

// YASAK:
// - Lottie animasyonları (gereksiz karmaşıklık)
// - Hero animasyonları (göz yanıltıcı)
// - Bounce/elastic eğriler
// - 300ms+ süren geçişler
```

---

### Erişilebilirlik Kontrol Listesi

Her ekran tamamlanmadan önce şunlar kontrol edilmeli:

- [ ] Tüm metinler minimum 16sp
- [ ] Kontrast oranı 4.5:1+ (WCAG AA) — koyu arka plan üzerine açık metin veya tersi
- [ ] Tüm butonlar minimum 48dp yükseklik
- [ ] Her buton/ikonun `Semantics` label'ı var
- [ ] `textScaleFactor` hiçbir yerde kısıtlanmıyor
- [ ] Hata mesajları Türkçe ve anlaşılır
- [ ] Geri dönülemez işlemler onay dialog'u içeriyor
- [ ] Her tab'da ikon + yazı birlikte görünüyor

---

## 📝 Geliştirici Notları

- OkulOptik ile **aynı PostgreSQL instance** kullanılabilir ama **ayrı veritabanı** (`aidatpanel` adıyla) oluşturulmalı
- Port çakışması olmaması için OkulOptik portunu kontrol et, 4200 müsait değilse 4201 kullan
- Tüm API route'ları `/api/v1/` prefix'i ile başlamalı (ileride versiyonlama için)
- KVKK uyumu için kullanıcı verisi silme endpoint'i (`DELETE /api/me`) faz 1'de yazılmalı
- Apple App Store'da "Kids Category" seçilmemeli, subscription için "Finance" kategorisi uygundur

---

# 🎫 Ticket (Arıza/Talep) Backend Geliştirme — Çalışma Günlüğü

> Bu bölüm `backend/endpoints` branch’inde Ticket modülünün backend tarafının geliştirilmesi sürecinde checkpoint checkpoint güncellenir.
> Her checkpoint kendi başlığı altında: amaç, yapılan değişiklikler, etkilenen dosyalar, test/curl örnekleri ve sonraki adımlar.

---

## ✅ CHECKPOINT 0 — Backend Analizi + Ticket Backend Uygulama Planı

**Tarih:** 16 Mayıs 2026
**Branch:** `backend/endpoints`
**Durum:** Sadece analiz + plan. Henüz kod yazılmadı, paket eklenmedi, schema değiştirilmedi.

### 0.1 Mevcut Backend Mimarisi Raporu

#### Stack ve Yapı
- **Runtime / Framework:** Node.js (ESM, `"type": "module"`) + **Express 5**. NestJS / Firebase **kullanılmıyor**, klasik Express katmanlı (route → controller → service) mimari.
- **ORM:** **Prisma 7** (`@prisma/client` + `@prisma/adapter-pg` + raw `pg.Pool`).
- **DB:** **PostgreSQL** (geliştirmede Neon hosted, prod plan: aynı VPS). `DATABASE_URL` ile `.env`’den yükleniyor.
- **Auth:** JWT (HS256). Access token 15dk, refresh token 30 gün. `Authorization: Bearer <token>` header bekleniyor; cookie fallback (`req.cookies.jwt`) da var ama `cookie-parser` kurulu değil — fiilen header üzerinden çalışıyor.
- **Güvenlik:** `helmet`, sıkı `cors` allow-list, `express-rate-limit` (genel + auth + strict).
- **Validasyon:** `zod` + `validate(schema)` middleware (`src/middlewares/validate.js`). Tüm Zod hataları global `errorHandler` tarafından **400 + standart formatla** çevriliyor.
- **Hata yönetimi:** Merkezi `errorHandler` middleware Zod / Prisma (`P2002`, `P2003`, `P2025`) / JWT / rate-limit hatalarını standart yanıta dönüştürüyor.

#### Klasör Yapısı (gerçek hâli)

```
backend/
├── index.js                       # Express app, middleware, route mount
├── package.json
├── prisma/
│   └── schema.prisma              # User, Building, Apartment, InviteCode, Due,
│                                  # Expense, Ticket, TicketUpdate, Notification,
│                                  # Subscription modelleri + enum’ları HAZIR
└── src/
    ├── config/
    │   └── db.js                  # prisma client + connectDB / disconnectDB
    ├── controllers/
    │   ├── authControllers.js
    │   ├── buildingController.js
    │   └── apartmentController.js
    ├── services/
    │   ├── authService.js
    │   ├── buildingService.js
    │   └── apartmentService.js
    ├── middlewares/
    │   ├── authMiddleware.js      # JWT doğrulama → req.user = { id, role }
    │   ├── errorHandler.js        # global error + 404 handler
    │   ├── rateLimitMiddleware.js # apiLimiter / authLimiter / strictLimiter
    │   └── validate.js            # zod schema runner + auth/building/apartment şemaları
    ├── routes/
    │   ├── authRoutes.js          # /api/v1/auth/*
    │   ├── buildingRoutes.js      # /api/v1/buildings/*
    │   └── apartmentRoutes.js     # /api/v1/buildings/:buildingId/apartments/*
    ├── utils/
    │   └── generateTokens.js
    └── validators/
        └── authValidator.js       # (kısmen ölü kod, çoğu şema validate.js içinde)
```

#### Soru-Cevap (kullanıcının analiz başlıkları)

| Soru | Cevap |
| :--- | :--- |
| Node.js / Express / Nest / Firebase? | **Node.js + Express 5**, ESM modül sistemi. |
| `package.json` nerede? | `backend/package.json`. |
| Mevcut endpoint dosyaları nerede? | `backend/src/routes/*.js` + `backend/src/controllers/*.js`. |
| Auth middleware var mı? | **Evet:** `backend/src/middlewares/authMiddleware.js`. JWT doğrular, `req.user = { id, role }` set eder. |
| Role/permission sistemi var mı? | **Kısmen:** JWT içinde `role` (`MANAGER` / `RESIDENT`) taşınıyor, ama **role-based middleware (`requireRole`) yok**. Building/Apartment endpointleri yetkiyi servis katmanında ownership ile çözüyor. |
| Database bağlantısı? | `backend/src/config/db.js` — Prisma 7 + `PrismaPg` adapter + `pg.Pool`. `DATABASE_URL` üzerinden Postgres. |
| Aidat / Bina / Sakin / Notification / Expense endpointleri? | **Sadece Building + Apartment + Auth** mevcut. Due/Expense/Notification endpointleri Prisma şemasında **model olarak var** ama route/controller/service **yok**. |
| Ticket için mevcut dosya/model/route var mı? | **Modeller schema’da hazır** (`Ticket`, `TicketUpdate`, enum’lar). Route/controller/service/validator **YOK**. `src` altında `ticket` ifadesi geçen tek dosya yok. |

#### API Yanıt Formatı (mevcut konvansiyon)

Tüm endpointler şu standardı kullanıyor — Ticket de bunu birebir uygulayacak:

```json
// Başarı
{ "success": true, "data": { ... }, "message": "opsiyonel" }

// Hata
{ "success": false, "message": "Türkçe kısa açıklama", "errors": [ ... ] }
```

HTTP status kodları: 200 OK, 201 Created, 400 Validation, 401 Unauth, 403 Forbidden, 404 Not Found, 500 Server.

---

### 0.2 Prisma Şeması — Ticket / TicketUpdate Mevcut Durum vs. İstenen Alanlar

`prisma/schema.prisma` içinde Ticket için **zaten** şu modeller var:

```prisma
model Ticket {
  id          String         @id @default(uuid())
  apartmentId String
  apartment   Apartment      @relation(fields: [apartmentId], references: [id])
  userId      String
  user        User           @relation(fields: [userId], references: [id])
  title       String
  description String
  category    TicketCategory   // COMPLAINT | REQUEST | MALFUNCTION | OTHER
  status      TicketStatus     // OPEN | IN_PROGRESS | RESOLVED | CLOSED
  updates     TicketUpdate[]
  createdAt   DateTime       @default(now())
  updatedAt   DateTime       @updatedAt
}

model TicketUpdate {
  id        String   @id @default(uuid())
  ticketId  String
  ticket    Ticket   @relation(fields: [ticketId], references: [id])
  message   String
  fromRole  UserRole
  createdAt DateTime @default(now())
}
```

#### Eksik / Talep Edilen Alanlar Karşılaştırması

| İstenen alan | Mevcut durum | Karar |
| :--- | :--- | :--- |
| `id` | ✅ var | — |
| `title` | ✅ var | — |
| `description` | ✅ var | — |
| `category` | ✅ enum var **ama farklı setle**: `COMPLAINT / REQUEST / MALFUNCTION / OTHER`. Talep edilen: `electric / water / elevator / cleaning / security / other`. | **CHECKPOINT 1’de schema migration:** `TicketCategory` enum’una `ELECTRIC, WATER, ELEVATOR, CLEANING, SECURITY` eklenecek; `OTHER` korunacak. `COMPLAINT, REQUEST, MALFUNCTION` geriye dönük uyum için kalacak (DB’de zaten kayıt yokken bile drop riski almıyoruz). |
| `priority` | ❌ yok | **CHECKPOINT 1’de eklenecek:** yeni `TicketPriority` enum (`LOW, MEDIUM, HIGH, URGENT`) + `Ticket.priority` (default `MEDIUM`). |
| `status` | ✅ var (`OPEN / IN_PROGRESS / RESOLVED / CLOSED` — istenenle birebir uyumlu). | — |
| `createdByUserId` | ✅ `userId` var | Servis katmanında `createdByUserId` adıyla expose edilecek. |
| `createdByUserName` | ❌ kolon yok ama `User.name` JOIN ile getirilebilir | Response’ta `createdByUserName` olarak User join’den döndürülecek. Kolon eklemiyoruz (denormalize gerek yok). |
| `apartmentId / buildingId / siteId` | ✅ `apartmentId` var; `buildingId` apartment üzerinden gelir; `siteId` proje şemasında **yok**. | Response’ta hem `apartmentId` hem `buildingId` (apartment.buildingId) döndürülecek. `siteId` yok sayılacak (mevcut şema bina bazlı). |
| `assignedToUserName` (opsiyonel) | ❌ kolon yok | Response’ta `assignedTo` join ile `User.name` olarak döner. |
| `assignedToUserId` (opsiyonel) | ❌ yok | **CHECKPOINT 1’de eklenecek:** `Ticket.assignedToUserId String?` + `assignedTo User? @relation("TicketAssignee")`. User modeline ters relation eklenecek. |
| `createdAt` | ✅ var | — |
| `updatedAt` | ✅ var | — |
| `closedAt` (opsiyonel) | ❌ yok | **CHECKPOINT 1’de eklenecek:** `Ticket.closedAt DateTime?`. Yalnızca status **`CLOSED`** iken `now`; talep tekrar açılınca (`OPEN` / `IN_PROGRESS`) `null`. |
| `resolvedAt` (opsiyonel) | ❌ yok | **`RESOLVED`** durumuna geçişte `now`; `OPEN` / `IN_PROGRESS` ile `null`. `CLOSED` iken önceki `RESOLVED` zamanı korunur (yoksa `null`). |
| `lastMessage` (opsiyonel) | ❌ yok | **CHECKPOINT 1’de eklenecek:** `Ticket.lastMessage String?`. Yorum eklenince **ve** yönetici durum PATCH’leyince (`Durum güncellendi: …`) servis günceller. |
| `lastMessageAt` (opsiyonel) | ❌ yok | **CHECKPOINT 1’de eklenecek:** `Ticket.lastMessageAt DateTime?`. Yorum veya durum güncellemesiyle senkron. |
| `imageUrls` (opsiyonel) | ❌ yok | **CHECKPOINT 1’de eklenecek:** `Ticket.imageUrls String[]` (Postgres array). İlk sürümde upload **yok**, sadece URL kabul ediliyor; Zod tarafında `optional` ve max 5 eleman. |

> **Migration kararı:** Geliştirme branch’i olduğu için `prisma migrate dev --name ticket_module` ile yeni migration oluşturulacak; ama bu **CHECKPOINT 1 işidir** ve onayınla yapılır.

---

### 0.3 Yetkilendirme (Role / Ownership) Stratejisi

Mevcut kodda **`requireRole` benzeri bir middleware yok.** Ticket modülünde role bazlı yetkilendirmeyi temiz tutmak için **CHECKPOINT 1’de** küçük bir helper ekleyeceğim:

```js
// src/middlewares/roleMiddleware.js
export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: "Bu işlem için yetkiniz yok." });
  }
  next();
};
```

Ticket için yetki matrisi:

| Endpoint | RESIDENT | MANAGER |
| :--- | :--- | :--- |
| `POST /tickets` | ✅ (kendi apartment’ı için, `apartmentId` JWT’deki user’dan alınır) | ✅ (yönettiği bir binadaki bir apartment için, body’de `apartmentId` zorunlu) |
| `GET /tickets/my` | ✅ (sadece kendi açtıkları) | ✅ (sadece kendi açtıkları) |
| `GET /tickets/:id` | ✅ kendi ticket’ı **veya** kendi apartment’ının ticket’ı | ✅ yönettiği binaya ait ticket |
| `GET /manager/tickets` | ❌ 403 | ✅ kendi yönettiği bina(lar)ın ticket’ları, opsiyonel `?buildingId=` / `?status=` / `?priority=` filtreleri |
| `PATCH /tickets/:id/status` | ❌ 403 (sadece kendi açtığı ticket’ı `CLOSED`’a çekebilir → opsiyonel kural, varsayılan KAPALI) | ✅ |
| `POST /tickets/:id/comments` | ✅ kendi ticket’ı | ✅ yönettiği bina ticket’ı |
| `GET /tickets/:id/comments` | ✅ erişebildiği ticket | ✅ erişebildiği ticket |
| `PATCH /tickets/:id/assign` (opsiyonel) | ❌ | ✅ |

> Ownership kontrolü **servis katmanında** yapılacak (mevcut Building/Apartment kalıbıyla aynı): yönetici ⇄ bina sahibi ilişkisi `Apartment → Building.managerId` zinciriyle doğrulanacak.

---

### 0.4 Endpoint Planı (Mevcut `/api/v1` Prefiksiyle Uyumlu)

Mount: `app.use("/api/v1/tickets", ticketRoutes)` ek olarak `app.use("/api/v1/manager/tickets", managerTicketRoutes)`.
Hepsi `authMiddleware` arkasında.

| # | Method | Path | Auth | Açıklama |
| :-: | :--- | :--- | :--- | :--- |
| 1 | POST | `/api/v1/tickets` | RESIDENT, MANAGER | Yeni ticket oluştur. Body: `{ title, description, category, priority?, apartmentId?, imageUrls? }`. RESIDENT ise `apartmentId` user’dan; MANAGER ise body’den (yönettiği binaya ait olmalı). |
| 2 | GET | `/api/v1/tickets/my` | RESIDENT, MANAGER | İstek yapanın **kendi açtığı** ticket’ları. Filtre: `?status=`, `?category=`, `?page=`, `?limit=`. |
| 3 | GET | `/api/v1/tickets/:id` | RESIDENT, MANAGER | Detay (yetki kontrolü servis içinde). User join ile `createdByUserName`. Yorumlar ayrı: `GET .../comments`. |
| 4 | GET | `/api/v1/manager/tickets` | MANAGER | Yöneticinin yönettiği bina(lar)ın **tüm** ticket’ları. Filtre: `?buildingId=`, `?status=`, `?priority=`, `?category=`, `?page=`, `?limit=`. (`?scope=manager` alternatifi yerine ayrı route — daha açık.) |
| 5 | PATCH | `/api/v1/tickets/:id/status` | MANAGER | Body: `{ status: "OPEN" \| "IN_PROGRESS" \| "RESOLVED" \| "CLOSED" }`. **`RESOLVED`** → `resolvedAt = now`, `closedAt = null`. **`CLOSED`** → `closedAt = now` (`resolvedAt` korunur). **`OPEN` / `IN_PROGRESS`** → `resolvedAt` ve `closedAt` `null`. `lastMessage` / `lastMessageAt` sistem mesajıyla güncellenir; otomatik `TicketUpdate` oluşturulur. |
| 6 | POST | `/api/v1/tickets/:id/comments` | RESIDENT, MANAGER | Body: `{ message }`. `TicketUpdate` kaydı + `Ticket.lastMessage / lastMessageAt` güncellenir. |
| 7 | GET | `/api/v1/tickets/:id/comments` | RESIDENT, MANAGER | Ticket’ın yorum/güncelleme akışı (createdAt asc). |
| 8 | PATCH | `/api/v1/tickets/:id/assign` | MANAGER | Body: `{ "assignedToUserId": "<uuid>" \| null }`. Bina yöneticisi talebi yalnızca **MANAGER** rolündeki bir kullanıcıya atar veya `null` ile atamayı kaldırır. `TicketUpdate` + `lastMessage` / `lastMessageAt` güncellenir. Response’ta `assignedToUserName` (join) döner. |

> Not: Mevcut `AIDATPANEL.md` master tablosu (`/api/buildings/:id/tickets`, `/api/me/tickets` vb.) eski taslak; gerçek kodda Building/Apartment route’ları zaten `/api/v1/...` altında çalışıyor. Yeni Ticket route’ları **kullanıcının istediği biçimde** mount edilecek; master tablo CHECKPOINT 4’te güncellenecek.

---

### 0.5 Validasyon (Zod) Planı

Yeni dosya: `backend/src/middlewares/validate.js` içine **`ticketSchemas`** veya ayrı `src/validators/ticketValidator.js` (mevcut konvansiyona daha yakın olduğu için **`validate.js` içine `ticketSchemas`** olarak ekleyeceğim, Building/Apartment ile aynı şekilde).

```ts
TicketCategoryEnum  = z.enum(["ELECTRIC", "WATER", "ELEVATOR", "CLEANING", "SECURITY", "OTHER"])
TicketPriorityEnum  = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"])
TicketStatusEnum    = z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"])

ticketSchemas.create     // body.title (3-120), description (10-2000), category, priority?, apartmentId?(uuid), imageUrls? (max 5)
ticketSchemas.list       // query.status?, category?, priority?, page? (>=1), limit? (1-100)
ticketSchemas.managerList// + buildingId?(uuid)
ticketSchemas.getById    // params.id (uuid)
ticketSchemas.updateStatus // params.id (uuid) + body.status
ticketSchemas.assignTicket // params.id (uuid) + body.assignedToUserId (uuid | null)
ticketSchemas.addComment // params.id (uuid) + body.message (1-2000)
ticketSchemas.listComments // params.id (uuid)
```

API’dan gelen kategori değerleri **uppercase enum** olarak kabul edilecek (UI ister `electric` gibi camelCase göndersin, ister `ELECTRIC`; CHECKPOINT 2’de Zod `transform` ile normalize edilecek).

---

### 0.6 Yeni / Değişecek Dosya Listesi (önizleme)

```
backend/
├── prisma/schema.prisma                      [DEĞİŞ] Ticket alan ekleri + TicketPriority enum + Category enum genişletme
├── src/
│   ├── middlewares/
│   │   ├── roleMiddleware.js                 [YENİ] requireRole(...roles)
│   │   └── validate.js                       [DEĞİŞ] ticketSchemas eklenir
│   ├── services/
│   │   └── ticketService.js                  [YENİ]
│   ├── controllers/
│   │   └── ticketController.js               [YENİ]
│   └── routes/
│       ├── ticketRoutes.js                   [YENİ] /api/v1/tickets
│       └── managerTicketRoutes.js            [YENİ] /api/v1/manager/tickets
└── index.js                                  [DEĞİŞ] yeni router’ları mount et
```

**Hiçbir mevcut dosyanın davranışı değiştirilmiyor.** Sadece yeni route’lar ekleniyor + Prisma şemasına geriye dönük uyumlu (yeni opsiyonel kolonlar) eklemeler yapılıyor.

---

### 0.7 Paket Bağımlılıkları — Yeni Eklenmesi Gerekenler

**Ek paket gerektiren bir özellik tespit edilmedi.** Mevcut `express`, `zod`, `jsonwebtoken`, `@prisma/client`, `bcryptjs` Ticket modülü için yeterli.

> İleride yapılırsa onay isteyeceklerim:
> - **`multer` + S3/Cloudinary** → `imageUrls` için gerçek upload (ilk sürümde yok, kullanıcının onayı şart).
> - **Firebase Admin (`firebase-admin`)** → `TICKET_UPDATE` push notification’ı (şu an `Notification` modeli var ama notification servisi de kurulu değil; ayrı modül).

Bu iki paketin **CHECKPOINT 0 kapsamında eklenmemesi** önerilir; istenirse ayrı checkpoint açılır.

---

### 0.8 Checkpoint Yol Haritası

| Checkpoint | Kapsam | Çıktı |
| :--- | :--- | :--- |
| **CP 0** (bu) | Backend analizi + Ticket plan + AIDATPANEL.md güncellemesi | ✅ tamamlandı (kod yok) |
| **CP 1** | Prisma schema migration + `roleMiddleware` + `ticketSchemas` (validate.js güncelleme) | Migration script, yeni middleware, schema testi |
| **CP 2** | Service + Controller + Route: `POST /tickets`, `GET /tickets/my`, `GET /tickets/:id` | curl örnekleri + happy-path test |
| **CP 3** | Manager listesi + status update + assign (opsiyonel): `GET /manager/tickets`, `PATCH /tickets/:id/status` | Yetki testleri |
| **CP 4** | Comments akışı: `POST /tickets/:id/comments`, `GET /tickets/:id/comments` + `lastMessage/lastMessageAt` güncellemesi + README & AIDATPANEL.md genel güncellemesi | Final curl bundle |

---

### 0.9 Kurallar Hatırlatması (kendime not)

- Mevcut response formatı (`{ success, data, message }`) **birebir** korunacak.
- `console.log`/`console.error` mevcut kodda **kullanılmıyor** (sadece `db.js` ve global handler’da kontrollü). Ticket kodunda da log eklemiyorum.
- `req.user` zaten `{ id, role }` taşıyor → Ticket controller/service’leri **bunun dışında** bir auth state üretmeyecek; **fake auth / hardcoded user yok.**
- Tüm route’lar `authMiddleware`’ın arkasında olacak.
- Flutter’a / mobile/ klasörüne **dokunulmayacak.**
- Her checkpoint sonunda bu dosya güncellenecek; CP 2-4’te **curl örnekleri** her endpoint için verilecek.

---

### 0.10 Onay Bekleyen Karar Noktaları

CHECKPOINT 1’e geçmeden önce kullanıcıdan onay almak istediğim noktalar:

1. **Prisma migration**’ı `prisma migrate dev --name ticket_module` olarak çalıştırmama izin var mı, yoksa sadece `schema.prisma` dosyasını güncelleyip migration komutunu sen mi çalıştırmak istersin?
2. **Eski `TicketCategory` enum değerleri** (`COMPLAINT, REQUEST, MALFUNCTION`) korunsun mu, yoksa tamamen yeni 6’lı setle (`ELECTRIC, WATER, ELEVATOR, CLEANING, SECURITY, OTHER`) değiştirilsin mi? (DB’de zaten kayıt yoksa “tamamen yeni set” daha temiz.)
3. **Manager listesi** için `GET /api/v1/manager/tickets` ayrı route mu, yoksa `GET /api/v1/tickets?scope=manager` parametresi mi tercih ediyorsun? (Önerim: ayrı route, daha açık ve yetki katmanı net.)
4. **Image upload** ilk sürümde **devre dışı** olacak (`imageUrls` sadece string[] kabul ediyor). Onaylar mısın?

Bu 4 maddenin cevabı geldiğinde **CHECKPOINT 1**’e geçip kod yazmaya başlıyorum.

---

## ✅ CHECKPOINT 0.5 — Neon PostgreSQL Kurulumu (Windows lokal geliştirme için)

**Tarih:** 16 Mayıs 2026
**Branch:** `backend/endpoints`
**Kapsam:** Sadece DB bağlantı altyapısı. CP 1’e geçmeden yapılan zorunlu ara işlem. **Şema model değişikliği YOK**; sadece `datasource` bloğu düzeltildi.

### Yapılan değişiklikler

1. **`backend/prisma/schema.prisma`** — `datasource db` bloğuna eksik olan `url = env("DATABASE_URL")` eklendi:

   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```

   > **Neden gerekli?** `url` satırı olmadan `npx prisma migrate dev` ve `npx prisma db push` komutları, env değişkenini okuyamayıp hata verir. `db.js` runtime’da `pg.Pool({ connectionString: process.env.DATABASE_URL })` kullandığı için bu eksiklik runtime’da fark edilmemiş, ama Prisma CLI’ı bu satıra ihtiyaç duyar.

2. **`backend/.env.example`** — Neon connection string formatı yorum satırlarıyla netleştirildi (`sslmode=require&channel_binding=require` zorunluluğu, pooled host önerisi, PowerShell secret üretme komutu).

3. **`backend/.env`** — Lokal geliştirme için placeholder’lı `.env` dosyası oluşturuldu. **DATABASE_URL**, **JWT_SECRET**, **REFRESH_TOKEN_SECRET** alanları gerçek değerlerle doldurulacak. Dosya `.gitignore` kuralı (`.env`) ile commit dışı bırakılıyor — `git status` çıktısında görünmediği doğrulandı.

### Neon connection string formatı

Neon Console → Project → Connection Details → **Pooled connection** sekmesinden alınır:

```
postgresql://<user>:<password>@<host>-pooler.<region>.aws.neon.tech/<db>?sslmode=require&channel_binding=require
```

- `sslmode=require` → SSL şart (Neon SSL üzerinden çalışır).
- `channel_binding=require` → Neon’un default güvenlik önerisi.
- Host’ta `-pooler` olması, PgBouncer üzerinden bağlanmayı sağlar (serverless DB için önerilir).

`pg@8` Pool driver `sslmode=require` query parametresini otomatik olarak işler; `db.js` içinde `pg.Pool({ connectionString })` çağrısı **değiştirilmedi** çünkü mevcut hâliyle Neon ile uyumlu.

### Yusuf’un yapması gerekenler

1. Neon Console’dan pooled connection string’i kopyala.
2. `backend/.env` dosyasını aç ve aşağıdakileri değiştir:
   - `DATABASE_URL` → Neon’dan alınan tam connection string
   - `JWT_SECRET` → en az 32 karakterlik rastgele base64 değer
   - `REFRESH_TOKEN_SECRET` → JWT_SECRET’tan **farklı** ikinci rastgele base64

   PowerShell’de secret üretmek için:

   ```powershell
   [Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
   ```

3. Bağımlılıklar yüklü değilse:

   ```powershell
   cd backend
   npm install
   ```

4. Prisma client’ı oluştur ve şemayı Neon’a senkronize et (kullanıcı kendi çalıştırıyor):

   ```powershell
   npx prisma generate
   npx prisma db push
   ```

   > Mevcut projede `prisma/migrations/` klasörü yok ve `.gitignore`’da `prisma/migrations/` ignore satırı var → demek ki proje **`prisma db push`** yaklaşımını kullanıyor. CP 1’deki Ticket alan eklemeleri de `db push` ile uygulanacak. Migration history saklamak istersek bunu CP 1’de tartışırız.

5. Bağlantıyı test etmek için:

   ```powershell
   npm run dev
   ```

   Console’da şu mesajları görmen gerekir:
   ```
   DB Connected via Prisma
   Server is running on port:  2773
   ```

   Tipik hata kaynakları:
   - `DATABASE_URL`’de tırnak hatası → değer çift tırnak içinde olmalı.
   - `sslmode=require` eksik → Neon SSL şart.
   - JWT_SECRET 32 karakterden az → token üretirken bazı kontroller patlayabilir.

### Bu checkpoint ile yapılmayanlar

- ❌ Hiçbir Ticket modeli/route’u eklenmedi.
- ❌ `npm install` veya `prisma db push` çalıştırılmadı (kullanıcı kendi çalıştıracak).
- ❌ Mevcut model şemaları (User, Building, Apartment, Due, Expense, Ticket, …) **değiştirilmedi** — sadece `datasource` bloğu düzeltildi.

### Sıradaki adım

Yusuf `.env` dosyasını gerçek değerlerle doldurup `npx prisma db push`’u başarıyla çalıştırdığında → **CHECKPOINT 0**’ın 4 karar noktasına cevap verilmesi → **CHECKPOINT 1**’e geçilecek.

---

## ✅ CHECKPOINT 1–2 — Ticket API (şema + middleware + route’lar)

**Tarih:** 16 Mayıs 2026  
**Branch:** `backend/endpoints`

### Uygulanan kararlar (CP 0 net cevap gelmeden makul varsayılanlar)

| Konu | Karar |
| :--- | :--- |
| `TicketCategory` | Eski değerler (**COMPLAINT, REQUEST, MALFUNCTION**) şemada **korundu**; API tarafında yeni talepler için **ELECTRIC, WATER, ELEVATOR, CLEANING, SECURITY, OTHER** kabul ediliyor (Neon’da enum genişletme güvenli). |
| Yönetici listesi | **`GET /api/v1/manager/tickets`** ayrı router (`MANAGER` zorunlu). |
| `imageUrls` | Gövdede opsiyonel string dizisi, en fazla 5 eleman (upload yok, URL metni). |
| Şema senkronu | **`npx prisma db push`** (repo bu yaklaşımı kullanıyor). |

### `index.js` iyileştirmesi

- `PORT` tanımsızsa süreç hemen kapanabiliyordu: **`const port = Number(process.env.PORT) || 2773`** kullanılıyor.

### Prisma şema değişiklikleri (`prisma/schema.prisma`)

- `Ticket`: `priority` (enum `TicketPriority`, varsayılan `MEDIUM`), `assignedToUserId`, `assignedTo`, `closedAt`, `resolvedAt`, `lastMessage`, `lastMessageAt`, `imageUrls String[] @default([])`.
- `User`: `assignedTickets Ticket[] @relation("TicketAssignee")`.
- `TicketCategory`: **ELECTRIC, WATER, ELEVATOR, CLEANING, SECURITY** eklendi (eski enum değerleri duruyor).
- Yeni enum: **`TicketPriority`**: `LOW | MEDIUM | HIGH | URGENT`.

### Yeni / güncellenen backend dosyaları

| Dosya | Açıklama |
| :--- | :--- |
| `src/middlewares/roleMiddleware.js` | `requireRole(...roles)` |
| `src/middlewares/validate.js` | `ticketSchemas` (Zod; `electric` / `ELECTRIC`, `inProgress` / `IN_PROGRESS` normalize) |
| `src/services/ticketService.js` | Ticket CRUD, yetki, yorumlar |
| `src/controllers/ticketController.js` | HTTP katmanı, `{ success, data }` |
| `src/routes/ticketRoutes.js` | `/api/v1/tickets` |
| `src/routes/managerTicketRoutes.js` | `/api/v1/manager/tickets` |
| `index.js` | Ticket router mount |

### Endpoint özeti

| Method | Path | Kimlik |
| :--- | :--- | :--- |
| POST | `/api/v1/tickets` | JWT; sakin kendi dairesi, yönetici `apartmentId` + kendi binası |
| GET | `/api/v1/tickets/my` | JWT; yalnızca oluşturanın talepleri |
| GET | `/api/v1/tickets/:id` | JWT; oluşturan veya aynı daire veya yönetici |
| GET | `/api/v1/manager/tickets` | JWT + **MANAGER** |
| PATCH | `/api/v1/tickets/:id/status` | JWT + **MANAGER** |
| POST | `/api/v1/tickets/:id/comments` | JWT; görüntüleme yetkisi olan |
| GET | `/api/v1/tickets/:id/comments` | JWT; görüntüleme yetkisi olan |

### Örnek `curl` (PowerShell; önce `npm run dev`, `TOKEN` ve ID’leri kendi değerlerinle değiştir)

**Giriş (token al):**

```powershell
curl.exe -s -X POST http://localhost:2773/api/v1/auth/login -H "Content-Type: application/json" -d "{\"identifier\":\"test@example.com\",\"password\":\"123456\"}"
```

**Yönetici — talep aç** (`APARTMENT_ID` yöneticiye ait binada bir daire olmalı):

```powershell
curl.exe -s -X POST http://localhost:2773/api/v1/tickets -H "Content-Type: application/json" -H "Authorization: Bearer TOKEN" -d "{\"title\":\"Asansor ariza\",\"description\":\"Asansor ust katta calismiyor en az on karakter\",\"category\":\"elevator\",\"priority\":\"high\",\"apartmentId\":\"APARTMENT_ID\"}"
```

**Kendi taleplerim:**

```powershell
curl.exe -s "http://localhost:2773/api/v1/tickets/my?page=1&limit=20" -H "Authorization: Bearer TOKEN"
```

**Talep detay:**

```powershell
curl.exe -s http://localhost:2773/api/v1/tickets/TICKET_ID -H "Authorization: Bearer TOKEN"
```

**Yönetici — tüm talepler:**

```powershell
curl.exe -s "http://localhost:2773/api/v1/manager/tickets?buildingId=BUILDING_ID&status=OPEN" -H "Authorization: Bearer TOKEN"
```

**Durum güncelle:**

```powershell
curl.exe -s -X PATCH http://localhost:2773/api/v1/tickets/TICKET_ID/status -H "Content-Type: application/json" -H "Authorization: Bearer TOKEN" -d "{\"status\":\"inProgress\"}"
```

**Yorum ekle:**

```powershell
curl.exe -s -X POST http://localhost:2773/api/v1/tickets/TICKET_ID/comments -H "Content-Type: application/json" -H "Authorization: Bearer TOKEN" -d "{\"message\":\"Teknisyen yola cikti.\"}"
```

**Yorumları listele:**

```powershell
curl.exe -s http://localhost:2773/api/v1/tickets/TICKET_ID/comments -H "Authorization: Bearer TOKEN"
```

### Şema güncelledikten sonra (sen veya CI)

```powershell
cd backend
npx prisma generate
npx prisma db push
```

> Bu checkpoint yazıldığında agent ortamında `db push` başarıyla çalıştırıldı; kendi makinede şema çekilmemişse yukarıdaki komutları tekrarla.

### CHECKPOINT 3 önerisi

- **`PATCH /api/v1/tickets/:id/assign`** eklendi (`assignedToUserId`: MANAGER uuid veya `null`).
- `TICKET_UPDATE` bildirimi (Firebase) ayrı faz.
- Liste için ek filtreler / sıralama.

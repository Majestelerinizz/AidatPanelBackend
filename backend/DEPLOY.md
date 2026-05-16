# AidatPanel backend — dağıtım notları

**Güncel API özeti:** Bu repoda fiili route listesi için [GUNCEL_BACKEND_OZET.md](./GUNCEL_BACKEND_OZET.md) dosyasına bakın.

## Gereksinimler

- **Node.js** 20+ (önerilen: 22 LTS)
- **PostgreSQL** (Neon veya başka sağlayıcı)
- Ortam değişkenleri: `.env.example` dosyasına bakın

## Yerelde üretim benzeri çalıştırma

```bash
cd backend
npm ci
npx prisma generate
npx prisma db push   # veya migrate deploy
NODE_ENV=production npm start
```

## Ortam değişkenleri (üretim)

| Değişken | Açıklama |
|----------|----------|
| `DATABASE_URL` | PostgreSQL bağlantı dizesi (`sslmode=require` Neon için) |
| `JWT_SECRET` / `REFRESH_TOKEN_SECRET` | Güçlü, rastgele değerler |
| `JWT_EXPIRES_IN` | Örn. `15m` veya `1h` |
| `PORT` | Örn. `2773` veya platformun verdiği `PORT` |
| `NODE_ENV` | `production` |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | İsteğe bağlı; FCM için servis hesabı JSON string |

## Sağlık kontrolü

Deploy sonrası:

```http
┌ET /api/v1/health
```

Beklenen: `{ "ok": true, "service": "aidatpanel-api" }`  
Bu route **genel API rate limit’inin dışında** tanımlıdır (probe dostu).

## CORS

`src/app.js` içindeki `allowedOrigins` listesine canlı web / admin URL’lerinizi ekleyin.

## CI

`.github/workflows/backend-ci.yml` — push/PR’da `prisma validate` ve `npm test` çalışır (veritabanı gerekmez).

## Platform ipuçları

- **Docker:** `Dockerfile` eklemedik; istersen `node:22-alpine` + `npm ci` + `CMD ["node","index.js"]` ile tek aşama yeterli.
- **PaaS (Railway, Render, Fly):** `root` olarak `backend` klasörünü seçin; build’de `npx prisma generate`, start’ta `node index.js`.
- **Neon:** Cold start sonrası ilk istek 1–2 sn sürebilir; health probe aralığını buna göre ayarlayın.

// Prisma 7+ Config dosyası
// https://pris.ly/d/config-datasource
//
// Prisma 7'den itibaren `url` artık schema.prisma içinde değil, burada tanımlanır.
// Bu dosya `prisma generate`, `prisma db push`, `prisma migrate`, `prisma studio`
// gibi CLI komutları tarafından otomatik okunur.
//
// Runtime'da (uygulama kodu) ise bağlantı `src/config/db.js` içindeki
// PrismaPg adapter + pg.Pool üzerinden ayrıca yapılır.

import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: env("DATABASE_URL"),
  },
});

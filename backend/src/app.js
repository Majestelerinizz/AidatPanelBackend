import express from "express";
import cors from "cors";
import helmet from "helmet";
import authRouter from "./routes/authRoutes.js";
import buildingRoutes from "./routes/buildingRoutes.js";
import apartmentRoutes from "./routes/apartmentRoutes.js";
import ticketRoutes from "./routes/ticketRoutes.js";
import managerTicketRoutes from "./routes/managerTicketRoutes.js";
import { apiLimiter } from "./middlewares/rateLimitMiddleware.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.js";

/**
 * Express uygulamasını oluşturur (test ve üretim ortak).
 * Dinleme ve veritabanı bağlantısı index.js sorumluluğundadır.
 */
export function buildApp() {
  const app = express();

  app.use(helmet());

  const allowedOrigins = [
    "http://localhost:3000",
    "http://localhost:4200",
    "http://localhost:2773",
    "http://api.aidatpanel.com:2773",
    "https://api.aidatpanel.com:2773",
    "http://aidatpanel.com",
    "https://aidatpanel.com",
  ];

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error("CORS policy violation"));
        }
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
    })
  );

  app.use(express.json());

  // Rate limit dışında — deploy / smoke probe için
  app.get("/api/v1/health", (_req, res) => {
    res.json({ ok: true, service: "aidatpanel-api" });
  });

  app.use("/api/v1", apiLimiter);

  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/buildings", buildingRoutes);
  app.use("/api/v1/buildings/:buildingId/apartments", apartmentRoutes);
  app.use("/api/v1/tickets", ticketRoutes);
  app.use("/api/v1/manager/tickets", managerTicketRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

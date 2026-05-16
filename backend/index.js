import { config } from "dotenv";
config();

import { buildApp } from "./src/app.js";
import { connectDB, disconnectDB } from "./src/config/db.js";

const app = buildApp();

const port = Number(process.env.PORT) || 2773;

connectDB();
const server = app.listen(port, () => {
  console.log("Server is running on port: ", port);
});

process.on("unhandledRejection", (err) => {
  console.error("Unhandled Rejection:", err);
  server.close(async () => {
    await disconnectDB();
    process.exit(1);
  });
});

process.on("uncaughtException", async (err) => {
  console.error("Uncaught Exception:", err);
  await disconnectDB();
  process.exit(1);
});

if (process.env.NODE_ENV === "production") {
  process.on("SIGTERM", async () => {
    console.log("SIGTERM received, shutting down gracefully");
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  });
}

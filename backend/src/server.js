import { env } from "./config/env.js";
import { app } from "./app.js";
import { prisma } from "./config/database.js";

const server = app.listen(env.PORT, env.HOST, () => {
  console.log(`Omprengin API is running at http://${env.HOST}:${env.PORT}`);
});

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received, shutting down server gracefully...`);
  // Force-exit if open connections keep the server alive too long.
  setTimeout(() => process.exit(1), 10_000).unref();
  server.close(async () => {
    await prisma.$disconnect();
    console.log("Database connection closed.");
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

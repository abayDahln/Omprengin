import { env } from "./config/env.js";
import { app } from "./app.js";
import { prisma } from "./config/database.js";

const server = app.listen(env.PORT, env.HOST, () => {
  console.log(`Omprengin API is running at http://${env.HOST}:${env.PORT}`);
});

// Bound slow clients: a request may take up to two minutes (large photo uploads on a
// school connection), while headers must arrive quickly. Keep-alive sits just above the
// 60-second idle timeout used by most load balancers so they do not race the server.
server.requestTimeout = 120_000;
server.headersTimeout = 20_000;
server.keepAliveTimeout = 65_000;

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
  // Keep-alive sockets would otherwise hold the server open until the force-exit timer.
  server.closeIdleConnections?.();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

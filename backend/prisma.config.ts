import "dotenv/config";
import { defineConfig } from "prisma/config";
import { databaseUrlFromEnvironment } from "./src/config/connection-string.js";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: databaseUrlFromEnvironment(),
  },
});

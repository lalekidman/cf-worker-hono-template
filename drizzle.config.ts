import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/apps/database/schemas/**/*.ts",
  out: "./migrations",
  driver: "d1-http"
});

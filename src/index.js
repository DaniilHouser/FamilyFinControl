import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { initSchema } from "./db/schema.js";
import { createBot } from "./bot/index.js";
import { closeDb } from "./db/index.js";
import { config } from "./config.js";
import { logger } from "./logger.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "..", "data");

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

initSchema();
logger.info("Database initialized");

const bot = createBot(config.botToken);

const app = express();
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

bot
  .launch()
  .then(() => logger.info("Telegram bot started"))
  .catch((err) => {
    logger.error({ err }, "Failed to start bot");
    process.exit(1);
  });

app.listen(config.port, () => {
  logger.info(`Express server running on port ${config.port}`);
});

const shutdown = (signal) => {
  logger.info(`${signal} received. Shutting down...`);
  bot.stop(signal);
  closeDb();
  process.exit(0);
};

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { initSchema } from "./db/schema.js";
import { createBot } from "./bot/index.js";
import { closeDb } from "./db/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "..", "data");

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

initSchema();
console.log("Database initialized");

const bot = createBot(process.env.BOT_TOKEN);

const app = express();
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

const PORT = process.env.PORT || 3000;

bot
  .launch()
  .then(() => console.log("Telegram bot started"))
  .catch((err) => {
    console.error("Failed to start bot:", err.message);
    process.exit(1);
  });

app.listen(PORT, () => {
  console.log(`Express server running on port ${PORT}`);
});

const shutdown = (signal) => {
  console.log(`\n${signal} received. Shutting down...`);
  bot.stop(signal);
  closeDb();
  process.exit(0);
};

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

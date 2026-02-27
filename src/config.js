export const config = {
  botToken: process.env.BOT_TOKEN,
  port: Number(process.env.PORT) || 3000,
  currency: process.env.CURRENCY_SYMBOL || "$",
  dbPath: process.env.DB_PATH || "data/finance.db",
  adminIds: (process.env.ADMIN_IDS || "")
    .split(",")
    .map((id) => Number(id.trim()))
    .filter(Boolean),
};

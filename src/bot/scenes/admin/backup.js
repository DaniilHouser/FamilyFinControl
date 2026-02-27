import fs from "fs";
import path from "path";
import { Markup } from "telegraf";
import { adminService } from "../../../services/admin.js";

export function registerBackup(scene) {
  scene.action("adm_backup", async (ctx) => {
    await ctx.answerCbQuery();
    const dbPath = adminService.getDbPath();

    if (!fs.existsSync(dbPath)) {
      await ctx.editMessageText("Файл БД не найден.", {
        ...Markup.inlineKeyboard([[Markup.button.callback("⬅️ Назад", "adm_back")]]),
      });
      return;
    }

    const stats = fs.statSync(dbPath);
    const sizeMb = (stats.size / 1024 / 1024).toFixed(2);
    const tmpPath = dbPath + ".backup";

    fs.copyFileSync(dbPath, tmpPath);

    await ctx.deleteMessage().catch(() => {});
    await ctx.replyWithDocument(
      { source: tmpPath, filename: `finance_backup_${new Date().toISOString().slice(0, 10)}.db` },
      { caption: `💾 Бэкап БД (${sizeMb} MB)` },
    );

    fs.unlinkSync(tmpPath);

    await ctx.reply("🛡 Админ-панель:", {
      ...Markup.inlineKeyboard([[Markup.button.callback("⬅️ Меню админки", "adm_back")]]),
    });
  });
}

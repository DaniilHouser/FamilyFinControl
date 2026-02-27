import { Markup } from "telegraf";
import { adminService } from "../../../services/admin.js";
import { money } from "../../helpers.js";

export function registerStats(scene) {
  scene.action("adm_stats", async (ctx) => {
    await ctx.answerCbQuery();
    const stats = adminService.getStats();
    const text = [
      "📊 <b>Статистика бота</b>\n",
      `👥 Пользователей: ${stats.userCount}`,
      `👨‍👩‍👧‍👦 Семей: ${stats.familyCount}`,
      `💳 Транзакций: ${stats.transactionCount.toLocaleString()}`,
      `💰 Общий объём: ${money(stats.totalVolume)}`,
    ].join("\n");

    await ctx.editMessageText(text, {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([[Markup.button.callback("⬅️ Назад", "adm_back")]]),
    });
  });
}

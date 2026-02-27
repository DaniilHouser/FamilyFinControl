import { Scenes, Markup } from "telegraf";
import { isAdmin } from "../../helpers.js";
import { mainMenuKeyboard } from "../../keyboards.js";
import { registerUserManagement } from "./userManagement.js";
import { registerCategoryManagement, handleCategoryMessage } from "./categoryManagement.js";
import { registerStats } from "./stats.js";
import { registerBroadcast, handleBroadcastMessage } from "./broadcast.js";
import { registerBackup } from "./backup.js";

export const adminScene = new Scenes.BaseScene("admin");

async function showAdminMenu(ctx, edit = false) {
  const text = "🛡 <b>Админ-панель</b>\n\nВыберите раздел:";
  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback("👥 Пользователи", "adm_users")],
    [Markup.button.callback("🏷 Категории (глобальные)", "adm_categories")],
    [Markup.button.callback("📊 Статистика", "adm_stats")],
    [Markup.button.callback("📢 Рассылка", "adm_broadcast")],
    [Markup.button.callback("💾 Бэкап БД", "adm_backup")],
    [Markup.button.callback("🔙 Главное меню", "adm_exit")],
  ]);

  if (edit) {
    await ctx.editMessageText(text, { parse_mode: "HTML", ...keyboard });
  } else {
    await ctx.reply(text, { parse_mode: "HTML", ...keyboard });
  }
}

adminScene.enter(async (ctx) => {
  if (!isAdmin(ctx.from.id)) {
    await ctx.reply("Доступ запрещён.");
    return ctx.scene.leave();
  }
  ctx.scene.state.step = null;
  await showAdminMenu(ctx);
});

adminScene.action("adm_back", async (ctx) => {
  await ctx.answerCbQuery();
  ctx.scene.state.step = null;
  await showAdminMenu(ctx, true);
});

adminScene.action("adm_exit", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.deleteMessage().catch(() => {});
  await ctx.reply("Главное меню:", mainMenuKeyboard(ctx.from.id));
  return ctx.scene.leave();
});

registerUserManagement(adminScene);
registerCategoryManagement(adminScene);
registerStats(adminScene);
registerBroadcast(adminScene);
registerBackup(adminScene);

adminScene.on("message", async (ctx) => {
  const text = ctx.message?.text?.trim();
  if (!text) return;

  if (text === "❌ Отмена") {
    ctx.scene.state.step = null;
    await showAdminMenu(ctx);
    return;
  }

  if (handleCategoryMessage(ctx, text)) return;
  if (handleBroadcastMessage(ctx, text)) return;
});

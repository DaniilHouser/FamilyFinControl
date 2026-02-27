import { Scenes, Markup } from "telegraf";
import { financeService } from "../../../services/finance.js";
import { sendOrEdit } from "../../helpers.js";
import { mainMenuKeyboard, MAIN_MENU_LABELS } from "../../keyboards.js";
import { registerAccountActions, showAccountList, handleAccountMessage } from "./accountSettings.js";
import { registerExpenseActions, showExpenseList, handleExpenseMessage } from "./expenseSettings.js";

function getUser(ctx) {
  return financeService.getUserByTelegramId(ctx.from.id);
}

async function showSettingsMenu(ctx, edit = false) {
  const text = "⚙️ <b>Настройки</b>\n\nВыберите раздел:";
  const keyboard = Markup.inlineKeyboard([
    [Markup.button.callback("💳 Счета", "sm_accounts")],
    [Markup.button.callback("📋 Ежемесячные расходы", "sm_expenses")],
    [Markup.button.callback("🔙 Главное меню", "sm_exit")],
  ]);
  await sendOrEdit(ctx, text, { parse_mode: "HTML", ...keyboard }, edit);
}

export const settingsScene = new Scenes.BaseScene("settings");

settingsScene.enter(async (ctx) => {
  ctx.scene.state.step = null;
  await showSettingsMenu(ctx);
});

settingsScene.action("sm_back", async (ctx) => {
  await ctx.answerCbQuery();
  ctx.scene.state.step = null;
  await showSettingsMenu(ctx, true);
});

settingsScene.action("sm_exit", async (ctx) => {
  await ctx.answerCbQuery();
  await ctx.deleteMessage().catch(() => {});
  await ctx.reply("Главное меню:", mainMenuKeyboard(ctx.from.id));
  return ctx.scene.leave();
});

settingsScene.action("sm_accounts", async (ctx) => {
  await ctx.answerCbQuery();
  const user = getUser(ctx);
  if (!user) return ctx.scene.leave();
  await showAccountList(ctx, user.family_id, true);
});

settingsScene.action("sm_expenses", async (ctx) => {
  await ctx.answerCbQuery();
  const user = getUser(ctx);
  if (!user) return ctx.scene.leave();
  await showExpenseList(ctx, user.family_id, true);
});

registerAccountActions(settingsScene);
registerExpenseActions(settingsScene);

settingsScene.on("message", async (ctx) => {
  const text = ctx.message?.text?.trim();
  if (!text) return;

  const user = getUser(ctx);
  if (!user) return ctx.scene.leave();

  if (Object.values(MAIN_MENU_LABELS).includes(text)) {
    ctx.scene.state.step = null;
    await ctx.scene.leave();
    return;
  }

  if (text === "❌ Отмена") {
    ctx.scene.state.step = null;
    await showSettingsMenu(ctx);
    return;
  }

  if (handleAccountMessage(ctx, text, user)) return;
  if (handleExpenseMessage(ctx, text, user)) return;
});

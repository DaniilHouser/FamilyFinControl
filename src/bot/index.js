import { Telegraf, Scenes, session, Markup } from "telegraf";
import { registrationWizard } from "./scenes/registration/index.js";
import { incomeScene } from "./scenes/income.js";
import { expenseScene } from "./scenes/expense.js";
import { settingsScene } from "./scenes/settings/index.js";
import { adminScene } from "./scenes/admin/index.js";
import { financeService } from "../services/finance.js";
import { mainMenuKeyboard, MAIN_MENU_LABELS } from "./keyboards.js";
import { formatDashboard, formatTransaction, isAdmin, sendOrEdit } from "./helpers.js";
import { logger } from "../logger.js";

const PAGE_SIZE = 5;

export function createBot(token) {
  const bot = new Telegraf(token);

  bot.catch((err, ctx) => {
    logger.error({ err, updateType: ctx.updateType }, "Unhandled bot error");
    ctx.reply("Произошла ошибка. Попробуйте /start").catch(() => {});
  });

  const stage = new Scenes.Stage([
    registrationWizard,
    incomeScene,
    expenseScene,
    settingsScene,
    adminScene,
  ]);

  bot.use(session());

  bot.use(async (ctx, next) => {
    if (!ctx.from) return next();
    const user = financeService.getUserByTelegramId(ctx.from.id);
    if (user?.blocked) {
      return ctx.reply("Ваш аккаунт заблокирован. Обратитесь к администратору.");
    }
    return next();
  });

  bot.use(stage.middleware());

  bot.start(async (ctx) => {
    const user = financeService.getUserByTelegramId(ctx.from.id);
    if (user) {
      await ctx.reply(`👋 С возвращением, <b>${user.first_name}</b>!`, {
        parse_mode: "HTML",
        ...mainMenuKeyboard(ctx.from.id),
      });
    } else {
      await ctx.scene.enter("registration");
    }
  });

  bot.on("message", async (ctx, next) => {
    if (ctx.scene?.current) return next();

    const user = financeService.getUserByTelegramId(ctx.from.id);
    if (!user) {
      await ctx.scene.enter("registration");
      return;
    }

    const text = ctx.message?.text;

    if (text === MAIN_MENU_LABELS.dashboard) {
      return handleDashboard(ctx, user);
    }
    if (text === MAIN_MENU_LABELS.income) {
      return ctx.scene.enter("income");
    }
    if (text === MAIN_MENU_LABELS.expense) {
      return ctx.scene.enter("expense");
    }
    if (text === MAIN_MENU_LABELS.history) {
      return handleHistory(ctx, user, 0);
    }
    if (text === MAIN_MENU_LABELS.settings) {
      return ctx.scene.enter("settings");
    }
    if (text === MAIN_MENU_LABELS.admin) {
      if (!isAdmin(ctx.from.id)) return;
      return ctx.scene.enter("admin");
    }

    await ctx.reply(
      "Используйте меню для навигации:",
      mainMenuKeyboard(ctx.from.id),
    );
  });

  bot.action(/^hist_(\d+)$/, async (ctx) => {
    const offset = Number(ctx.match[1]);
    const user = financeService.getUserByTelegramId(ctx.from.id);
    if (!user) return;
    await ctx.answerCbQuery();
    await handleHistory(ctx, user, offset, true);
  });

  return bot;
}

async function handleDashboard(ctx, user) {
  const data = financeService.getDashboard(user.family_id);
  const text = formatDashboard(data);
  await ctx.reply(text, { parse_mode: "HTML" });
}

async function handleHistory(ctx, user, offset, edit = false) {
  const total = financeService.countTransactions(user.family_id);

  if (total === 0) {
    await sendOrEdit(ctx, "📋 История пуста — пока нет транзакций.", {}, edit);
    return;
  }

  const transactions = financeService.getHistory(
    user.family_id,
    PAGE_SIZE,
    offset,
  );
  let text = `📋 <b>История транзакций</b> (${offset + 1}–${offset + transactions.length} из ${total})\n\n`;
  text += transactions.map(formatTransaction).join("\n\n");

  const navButtons = [];
  if (offset > 0) {
    navButtons.push(
      Markup.button.callback(
        "⬅️ Назад",
        `hist_${Math.max(0, offset - PAGE_SIZE)}`,
      ),
    );
  }
  if (offset + PAGE_SIZE < total) {
    navButtons.push(
      Markup.button.callback("Вперёд ➡️", `hist_${offset + PAGE_SIZE}`),
    );
  }

  const opts = {
    parse_mode: "HTML",
    ...(navButtons.length ? Markup.inlineKeyboard(navButtons) : {}),
  };

  await sendOrEdit(ctx, text, opts, edit);
}

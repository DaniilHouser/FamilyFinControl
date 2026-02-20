import { Telegraf, Scenes, session } from "telegraf";
import { registrationWizard } from "./scenes/registration.js";
import { incomeScene } from "./scenes/income.js";
import { expenseScene } from "./scenes/expense.js";
import { userRepo } from "../db/repositories/user.js";
import { transactionRepo } from "../db/repositories/transaction.js";
import { financeService } from "../services/finance.js";
import { mainMenuKeyboard, MAIN_MENU_LABELS } from "./keyboards.js";
import { formatDashboard, formatTransaction } from "./helpers.js";
import { Markup } from "telegraf";

const PAGE_SIZE = 5;

export function createBot(token) {
  const bot = new Telegraf(token);

  const stage = new Scenes.Stage([
    registrationWizard,
    incomeScene,
    expenseScene,
  ]);

  bot.use(session());
  bot.use(stage.middleware());

  bot.start(async (ctx) => {
    const user = userRepo.findByTelegramId(ctx.from.id);
    if (user) {
      await ctx.reply(`👋 С возвращением, <b>${user.first_name}</b>!`, {
        parse_mode: "HTML",
        ...mainMenuKeyboard(),
      });
    } else {
      await ctx.scene.enter("registration");
    }
  });

  bot.on("message", async (ctx, next) => {
    if (ctx.scene?.current) return next();

    const user = userRepo.findByTelegramId(ctx.from.id);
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
      return handleSettings(ctx);
    }

    await ctx.reply("Используйте меню для навигации:", mainMenuKeyboard());
  });

  bot.action(/^hist_(\d+)$/, async (ctx) => {
    const offset = Number(ctx.match[1]);
    const user = userRepo.findByTelegramId(ctx.from.id);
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
  const total = transactionRepo.countByFamily(user.family_id);

  if (total === 0) {
    const msg = "📋 История пуста — пока нет транзакций.";
    if (edit) {
      await ctx.editMessageText(msg);
    } else {
      await ctx.reply(msg);
    }
    return;
  }

  const transactions = transactionRepo.findByFamily(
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

  if (edit) {
    await ctx.editMessageText(text, opts);
  } else {
    await ctx.reply(text, opts);
  }
}

async function handleSettings(ctx) {
  await ctx.reply(
    "⚙️ <b>Настройки</b>\n\nЭтот раздел будет доступен в следующих версиях.\nЗдесь можно будет:\n— Редактировать счета\n— Изменить ежемесячные расходы\n— Управлять семейным аккаунтом",
    { parse_mode: "HTML" },
  );
}

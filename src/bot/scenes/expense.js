import { Scenes, Markup } from "telegraf";
import { accountRepo } from "../../db/repositories/account.js";
import { userRepo } from "../../db/repositories/user.js";
import { financeService } from "../../services/finance.js";
import { parseAmount, money } from "../helpers.js";
import { accountButtons, mainMenuKeyboard } from "../keyboards.js";

const EXPENSE_CATEGORIES = [
  "Продукты",
  "Ресторан",
  "Транспорт",
  "Развлечения",
  "Здоровье",
  "Одежда",
  "Дом",
  "Прочее",
];

async function askAccount(ctx) {
  const user = userRepo.findByTelegramId(ctx.from.id);
  const accounts = accountRepo.findByFamily(user.family_id);

  if (!accounts.length) {
    await ctx.reply("У вас нет счетов. Добавьте их в настройках.");
    return ctx.scene.leave();
  }

  await ctx.reply("💸 <b>Новый расход</b>\n\nС какого счёта?", {
    parse_mode: "HTML",
    ...accountButtons(accounts),
  });
  return ctx.wizard.next();
}

async function askAmount(ctx) {
  if (ctx.callbackQuery?.data === "cancel") {
    await ctx.answerCbQuery();
    await ctx.reply("Отменено.");
    return ctx.scene.leave();
  }

  if (ctx.callbackQuery?.data?.startsWith("acc_")) {
    ctx.wizard.state.accountId = Number(ctx.callbackQuery.data.slice(4));
    await ctx.answerCbQuery();
  }

  await ctx.reply("Введите <b>сумму расхода</b>:", { parse_mode: "HTML" });
  return ctx.wizard.next();
}

async function askCategory(ctx) {
  const text = ctx.message?.text?.trim();
  const amount = parseAmount(text);
  if (amount === null) {
    await ctx.reply("Введите корректную сумму:");
    return;
  }
  ctx.wizard.state.amount = amount;

  const buttons = EXPENSE_CATEGORIES.map((c) =>
    Markup.button.callback(c, `cat_${c}`),
  );
  const rows = [];
  for (let i = 0; i < buttons.length; i += 2) {
    rows.push(buttons.slice(i, i + 2));
  }
  rows.push([Markup.button.callback("❌ Отмена", "cancel")]);

  await ctx.reply("Выберите <b>категорию</b>:", {
    parse_mode: "HTML",
    ...Markup.inlineKeyboard(rows),
  });
  return ctx.wizard.next();
}

async function askDescription(ctx) {
  if (ctx.callbackQuery?.data === "cancel") {
    await ctx.answerCbQuery();
    await ctx.reply("Отменено.");
    return ctx.scene.leave();
  }

  if (ctx.callbackQuery?.data?.startsWith("cat_")) {
    ctx.wizard.state.category = ctx.callbackQuery.data.slice(4);
    await ctx.answerCbQuery();
  }

  await ctx.reply('Введите <b>описание</b> (или "Пропустить"):', {
    parse_mode: "HTML",
    ...Markup.keyboard([["⏭ Пропустить"]])
      .resize()
      .oneTime(),
  });
  return ctx.wizard.next();
}

async function confirm(ctx) {
  const text = ctx.message?.text?.trim();
  ctx.wizard.state.description = text === "⏭ Пропустить" ? "" : text || "";

  const account = accountRepo.findById(ctx.wizard.state.accountId);
  const s = ctx.wizard.state;

  let warning = "";
  if (account.type === "credit_card") {
    const newDebt = account.balance + s.amount;
    if (newDebt > (account.credit_limit || 0)) {
      warning = "\n⚠️ Внимание: расход превысит кредитный лимит!";
    }
  } else if (account.balance < s.amount) {
    warning = "\n⚠️ Внимание: на счёте недостаточно средств!";
  }

  await ctx.reply(
    `💸 <b>Подтвердите расход:</b>\n\nСчёт: ${account.name}\nСумма: ${money(s.amount)}\nКатегория: ${s.category}\nОписание: ${s.description || "—"}${warning}`,
    {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([
        Markup.button.callback("✅ Подтвердить", "confirm"),
        Markup.button.callback("❌ Отмена", "cancel"),
      ]),
    },
  );
  return ctx.wizard.next();
}

async function save(ctx) {
  if (ctx.callbackQuery?.data === "cancel") {
    await ctx.answerCbQuery();
    await ctx.reply("Отменено.");
    return ctx.scene.leave();
  }

  if (ctx.callbackQuery?.data === "confirm") {
    await ctx.answerCbQuery();
    const user = userRepo.findByTelegramId(ctx.from.id);
    const s = ctx.wizard.state;

    financeService.addExpense({
      familyId: user.family_id,
      userId: user.id,
      accountId: s.accountId,
      amount: s.amount,
      category: s.category,
      description: s.description,
    });

    const account = accountRepo.findById(s.accountId);
    await ctx.reply(
      `✅ Расход записан!\n${account.name}: ${money(account.balance)}`,
      { parse_mode: "HTML", ...mainMenuKeyboard() },
    );
    return ctx.scene.leave();
  }
}

export const expenseScene = new Scenes.WizardScene(
  "expense",
  askAccount,
  askAmount,
  askCategory,
  askDescription,
  confirm,
  save,
);

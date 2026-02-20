import { Scenes, Markup } from "telegraf";
import { accountRepo } from "../../db/repositories/account.js";
import { userRepo } from "../../db/repositories/user.js";
import { financeService } from "../../services/finance.js";
import { parseAmount, money } from "../helpers.js";
import { accountButtons, mainMenuKeyboard } from "../keyboards.js";

const INCOME_SOURCES = ["Зарплата", "Перевод", "Фриланс", "Возврат", "Прочее"];

async function askSource(ctx) {
  const buttons = INCOME_SOURCES.map((s) => [
    Markup.button.callback(s, `src_${s}`),
  ]);
  buttons.push([Markup.button.callback("❌ Отмена", "cancel")]);
  await ctx.reply("💰 <b>Новый доход</b>\n\nВыберите источник:", {
    parse_mode: "HTML",
    ...Markup.inlineKeyboard(buttons),
  });
  return ctx.wizard.next();
}

async function askAccount(ctx) {
  if (ctx.callbackQuery?.data === "cancel") {
    await ctx.answerCbQuery();
    await ctx.reply("Отменено.");
    return ctx.scene.leave();
  }

  if (ctx.callbackQuery?.data?.startsWith("src_")) {
    ctx.wizard.state.source = ctx.callbackQuery.data.slice(4);
    await ctx.answerCbQuery();
  }

  const user = userRepo.findByTelegramId(ctx.from.id);
  const accounts = accountRepo.findByFamily(user.family_id);

  if (!accounts.length) {
    await ctx.reply("У вас нет счетов. Добавьте их в настройках.");
    return ctx.scene.leave();
  }

  await ctx.reply("На какой счёт зачислить?", accountButtons(accounts));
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

  await ctx.reply("Введите <b>сумму</b>:", { parse_mode: "HTML" });
  return ctx.wizard.next();
}

async function askDescription(ctx) {
  const text = ctx.message?.text?.trim();
  const amount = parseAmount(text);
  if (amount === null) {
    await ctx.reply("Введите корректную сумму:");
    return;
  }
  ctx.wizard.state.amount = amount;
  await ctx.reply('Введите <b>описание</b> (или нажмите "Пропустить"):', {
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

  await ctx.reply(
    `💰 <b>Подтвердите доход:</b>\n\nИсточник: ${s.source}\nСчёт: ${account.name}\nСумма: ${money(s.amount)}\nОписание: ${s.description || "—"}`,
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

    financeService.addIncome({
      familyId: user.family_id,
      userId: user.id,
      accountId: s.accountId,
      amount: s.amount,
      category: s.source,
      description: s.description,
    });

    const account = accountRepo.findById(s.accountId);
    await ctx.reply(
      `✅ Доход записан!\n${account.name}: ${money(account.balance)}`,
      { parse_mode: "HTML", ...mainMenuKeyboard() },
    );
    return ctx.scene.leave();
  }
}

export const incomeScene = new Scenes.WizardScene(
  "income",
  askSource,
  askAccount,
  askAmount,
  askDescription,
  confirm,
  save,
);

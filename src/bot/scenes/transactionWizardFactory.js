import { Scenes, Markup } from "telegraf";
import { financeService } from "../../services/finance.js";
import { parseAmount, money } from "../helpers.js";
import { accountButtons, mainMenuKeyboard } from "../keyboards.js";

export function createTransactionWizard(id, { type, icon, categoryScope, buildConfirmText }) {
  const steps = [];

  if (type === "income") {
    steps.push(async function askSource(ctx) {
      const user = financeService.getUserByTelegramId(ctx.from.id);
      const sources = financeService.getCategoriesByScope(user.family_id, categoryScope);
      const buttons = sources.map((s) => [
        Markup.button.callback(s.label, `src_${s.label}`),
      ]);
      buttons.push([Markup.button.callback("❌ Отмена", "cancel")]);
      await ctx.reply(`${icon} <b>Новый доход</b>\n\nВыберите источник:`, {
        parse_mode: "HTML",
        ...Markup.inlineKeyboard(buttons),
      });
      return ctx.wizard.next();
    });
  }

  steps.push(async function askAccount(ctx) {
    if (ctx.callbackQuery?.data === "cancel") {
      await ctx.answerCbQuery();
      await ctx.reply("Отменено.");
      return ctx.scene.leave();
    }
    if (ctx.callbackQuery?.data?.startsWith("src_")) {
      ctx.wizard.state.category = ctx.callbackQuery.data.slice(4);
      await ctx.answerCbQuery();
    }

    const user = financeService.getUserByTelegramId(ctx.from.id);
    const accounts = financeService.getAccountsByFamily(user.family_id);
    if (!accounts.length) {
      await ctx.reply("У вас нет счетов. Добавьте их в настройках.");
      return ctx.scene.leave();
    }

    const prompt = type === "income" ? "На какой счёт зачислить?" : `${icon} <b>Новый расход</b>\n\nС какого счёта?`;
    await ctx.reply(prompt, {
      parse_mode: "HTML",
      ...accountButtons(accounts),
    });
    return ctx.wizard.next();
  });

  steps.push(async function askAmount(ctx) {
    if (ctx.callbackQuery?.data === "cancel") {
      await ctx.answerCbQuery();
      await ctx.reply("Отменено.");
      return ctx.scene.leave();
    }
    if (ctx.callbackQuery?.data?.startsWith("acc_")) {
      ctx.wizard.state.accountId = Number(ctx.callbackQuery.data.slice(4));
      await ctx.answerCbQuery();
    }
    const label = type === "income" ? "сумму" : "сумму расхода";
    await ctx.reply(`Введите <b>${label}</b>:`, {
      parse_mode: "HTML",
      ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime(),
    });
    return ctx.wizard.next();
  });

  if (type === "expense") {
    steps.push(async function askCategory(ctx) {
      const text = ctx.message?.text?.trim();
      if (text === "❌ Отмена") {
        await ctx.reply("Отменено.", mainMenuKeyboard(ctx.from.id));
        return ctx.scene.leave();
      }
      const amount = parseAmount(text);
      if (amount === null) {
        await ctx.reply("Введите корректную сумму:");
        return;
      }
      ctx.wizard.state.amount = amount;

      const user = financeService.getUserByTelegramId(ctx.from.id);
      const categories = financeService.getCategoriesByScope(user.family_id, categoryScope);
      const buttons = categories.map((c) => Markup.button.callback(c.label, `cat_${c.label}`));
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
    });
  }

  steps.push(async function askDescription(ctx) {
    if (type === "income") {
      const text = ctx.message?.text?.trim();
      if (text === "❌ Отмена") {
        await ctx.reply("Отменено.", mainMenuKeyboard(ctx.from.id));
        return ctx.scene.leave();
      }
      const amount = parseAmount(text);
      if (amount === null) {
        await ctx.reply("Введите корректную сумму:");
        return;
      }
      ctx.wizard.state.amount = amount;
    } else {
      if (ctx.callbackQuery?.data === "cancel") {
        await ctx.answerCbQuery();
        await ctx.reply("Отменено.");
        return ctx.scene.leave();
      }
      if (ctx.callbackQuery?.data?.startsWith("cat_")) {
        ctx.wizard.state.category = ctx.callbackQuery.data.slice(4);
        await ctx.answerCbQuery();
      }
    }

    await ctx.reply('Введите <b>описание</b> (или нажмите "Пропустить"):', {
      parse_mode: "HTML",
      ...Markup.keyboard([["⏭ Пропустить"], ["❌ Отмена"]]).resize().oneTime(),
    });
    return ctx.wizard.next();
  });

  steps.push(async function confirm(ctx) {
    const text = ctx.message?.text?.trim();
    if (text === "❌ Отмена") {
      await ctx.reply("Отменено.", mainMenuKeyboard(ctx.from.id));
      return ctx.scene.leave();
    }
    ctx.wizard.state.description = text === "⏭ Пропустить" ? "" : text || "";

    const user = financeService.getUserByTelegramId(ctx.from.id);
    const account = financeService.getAccountById(ctx.wizard.state.accountId, user.family_id);
    const s = ctx.wizard.state;

    const confirmText = buildConfirmText(s, account);

    await ctx.reply(confirmText, {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([
        Markup.button.callback("✅ Подтвердить", "confirm"),
        Markup.button.callback("❌ Отмена", "cancel"),
      ]),
    });
    return ctx.wizard.next();
  });

  steps.push(async function save(ctx) {
    if (ctx.callbackQuery?.data === "cancel") {
      await ctx.answerCbQuery();
      await ctx.reply("Отменено.");
      return ctx.scene.leave();
    }
    if (ctx.callbackQuery?.data === "confirm") {
      await ctx.answerCbQuery();
      const user = financeService.getUserByTelegramId(ctx.from.id);
      const s = ctx.wizard.state;
      const method = type === "income" ? "addIncome" : "addExpense";

      financeService[method]({
        familyId: user.family_id,
        userId: user.id,
        accountId: s.accountId,
        amount: s.amount,
        category: s.category,
        description: s.description,
      });

      const account = financeService.getAccountById(s.accountId);
      await ctx.reply(
        `✅ ${type === "income" ? "Доход" : "Расход"} записан!\n${account.name}: ${money(account.balance)}`,
        { parse_mode: "HTML", ...mainMenuKeyboard(ctx.from.id) },
      );
      return ctx.scene.leave();
    }
  });

  const scene = new Scenes.WizardScene(id, ...steps);

  scene.action("cancel", async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.reply("Отменено.", mainMenuKeyboard(ctx.from.id));
    return ctx.scene.leave();
  });

  return scene;
}

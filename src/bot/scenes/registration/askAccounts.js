import { Markup } from "telegraf";
import { parseAmount, money } from "../../helpers.js";
import { BTN_BACK, BTN_NEXT } from "../../constants.js";

export function createAccountSteps({ reAskNameFn, askFixedExpensesFn }) {
  async function askCash(ctx) {
    await ctx.reply("💵 Введите сумму <b>наличных</b> (или 0):", {
      parse_mode: "HTML",
      ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]]).resize().oneTime(),
    });
  }

  function reAskCash(ctx) {
    const d = ctx.wizard.state.data;
    return ctx.reply(
      `✏️ <b>Наличные</b>. Сейчас: ${money(d.cash)}\nВведите новую сумму или нажмите "${BTN_NEXT}":`,
      { parse_mode: "HTML", ...Markup.keyboard([[BTN_NEXT], [BTN_BACK]]).resize().oneTime() },
    );
  }

  async function askCreditCard(ctx) {
    await ctx.reply("🏦 Добавим <b>кредитные карты</b>.\nВведите <b>название карты</b>:", {
      parse_mode: "HTML",
      ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]]).resize().oneTime(),
    });
    ctx.wizard.state.sub = "credit_name";
  }

  async function askShortDeposit(ctx) {
    await ctx.reply("📈 Добавим <b>краткосрочные вклады</b> (с которых можно снимать).\nВведите <b>название</b>:", {
      parse_mode: "HTML",
      ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]]).resize().oneTime(),
    });
    ctx.wizard.state.sub = "short_name";
  }

  async function askLongDeposit(ctx) {
    await ctx.reply("🔒 Добавим <b>долгосрочные вклады</b> (только пополнение).\nВведите <b>название</b>:", {
      parse_mode: "HTML",
      ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]]).resize().oneTime(),
    });
    ctx.wizard.state.sub = "long_name";
  }

  function reAskDebitCards(ctx) {
    const d = ctx.wizard.state.data;
    const list = d.debitCards.length > 0 ? d.debitCards.map((c) => `${c.name} (${money(c.balance)})`).join(", ") : "пока нет";
    return ctx.reply(`✏️ <b>Дебетовые карты</b>. Сейчас: ${list}\nДобавить ещё или перейти дальше:`, {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([
        Markup.button.callback("➕ Добавить ещё", "add_more"),
        Markup.button.callback("▶️ Далее", "next_step"),
        Markup.button.callback("⬅️ Назад", "back_debit"),
      ]),
    });
  }

  function reAskCreditCards(ctx) {
    const d = ctx.wizard.state.data;
    const list = d.creditCards.length > 0 ? d.creditCards.map((c) => `${c.name} (${money(c.balance)} / ${money(c.creditLimit)})`).join(", ") : "пока нет";
    return ctx.reply(`✏️ <b>Кредитные карты</b>. Сейчас: ${list}\nДобавить ещё или перейти дальше:`, {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([
        Markup.button.callback("➕ Добавить ещё", "add_more"),
        Markup.button.callback("▶️ Далее", "next_step"),
        Markup.button.callback("⬅️ Назад", "back_credit"),
      ]),
    });
  }

  function reAskShortDeposits(ctx) {
    const d = ctx.wizard.state.data;
    const list = d.shortDeposits.length > 0 ? d.shortDeposits.map((s) => `${s.name} (${money(s.balance)})`).join(", ") : "пока нет";
    return ctx.reply(`✏️ <b>Краткосрочные вклады</b>. Сейчас: ${list}\nДобавить ещё или перейти дальше:`, {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([
        Markup.button.callback("➕ Добавить ещё", "add_more"),
        Markup.button.callback("▶️ Далее", "next_step"),
        Markup.button.callback("⬅️ Назад", "back_short"),
      ]),
    });
  }

  function reAskLongDeposits(ctx) {
    const d = ctx.wizard.state.data;
    const list = d.longDeposits.length > 0 ? d.longDeposits.map((s) => `${s.name} (${money(s.balance)})`).join(", ") : "пока нет";
    return ctx.reply(`✏️ <b>Долгосрочные вклады</b>. Сейчас: ${list}\nДобавить ещё или перейти дальше:`, {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([
        Markup.button.callback("➕ Добавить ещё", "add_more"),
        Markup.button.callback("▶️ Далее", "next_step"),
        Markup.button.callback("⬅️ Назад", "back_long"),
      ]),
    });
  }

  async function processCash(ctx) {
    const d = ctx.wizard.state.data;
    const text = ctx.message?.text?.trim();
    if (text === BTN_BACK) { ctx.wizard.selectStep(1); return reAskNameFn(ctx); }
    if (text === BTN_NEXT) {
      await ctx.reply(`Оставляем наличные: ${money(d.cash)}.`);
      await ctx.reply("💳 Введите <b>название карты</b> (например: BofA, Chase):", {
        parse_mode: "HTML", ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]]).resize().oneTime(),
      });
      ctx.wizard.state.sub = "debit_name";
      return ctx.wizard.next();
    }
    if (text === "⏭ Пропустить") { d.cash = 0; }
    else {
      const amount = parseAmount(text);
      if (amount === null) { await ctx.reply("Введите корректную сумму (число):", { ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]]).resize().oneTime() }); return; }
      d.cash = amount;
    }
    await ctx.reply(`💵 Наличные: ${money(d.cash)}\n\n💳 Теперь добавим <b>дебетовые карты</b>.\nВведите <b>название карты</b> (например: BofA, Chase):`, {
      parse_mode: "HTML", ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]]).resize().oneTime(),
    });
    ctx.wizard.state.sub = "debit_name";
    return ctx.wizard.next();
  }

  async function processDebitCards(ctx) {
    const d = ctx.wizard.state.data;
    const sub = ctx.wizard.state.sub;
    if (ctx.callbackQuery?.data === "add_more") { await ctx.answerCbQuery(); await ctx.reply("Введите <b>название карты</b>:", { parse_mode: "HTML", ...Markup.keyboard([[BTN_BACK]]).resize().oneTime() }); ctx.wizard.state.sub = "debit_name"; return; }
    if (ctx.callbackQuery?.data === "next_step") { await ctx.answerCbQuery(); await askCreditCard(ctx); return ctx.wizard.next(); }
    if (ctx.callbackQuery?.data === "back_debit") { await ctx.answerCbQuery(); ctx.wizard.selectStep(2); return reAskCash(ctx); }
    const text = ctx.message?.text?.trim();
    if (text === BTN_BACK) { ctx.wizard.selectStep(2); return reAskCash(ctx); }
    if (text === "⏭ Пропустить") { await askCreditCard(ctx); return ctx.wizard.next(); }
    if (sub === "debit_name") { ctx.wizard.state.tempName = text; ctx.wizard.state.sub = "debit_balance"; await ctx.reply(`Введите <b>остаток</b> на карте "${text}":`, { parse_mode: "HTML", ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime() }); return; }
    if (sub === "debit_balance") {
      if (text === "❌ Отмена") { ctx.wizard.state.sub = "debit_name"; await ctx.reply("Ввод карты отменён. Введите <b>название карты</b> или пропустите:", { parse_mode: "HTML", ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]]).resize().oneTime() }); return; }
      const amount = parseAmount(text);
      if (amount === null) { await ctx.reply("Введите корректную сумму:"); return; }
      d.debitCards.push({ name: ctx.wizard.state.tempName, balance: amount });
      ctx.wizard.state.sub = "debit_name";
      await ctx.reply(`✅ Карта "${ctx.wizard.state.tempName}" добавлена: ${money(amount)}`, Markup.inlineKeyboard([Markup.button.callback("➕ Добавить ещё", "add_more"), Markup.button.callback("▶️ Далее", "next_step"), Markup.button.callback("⬅️ Назад", "back_debit")]));
    }
  }

  async function processCreditCards(ctx) {
    const d = ctx.wizard.state.data;
    const sub = ctx.wizard.state.sub;
    if (ctx.callbackQuery?.data === "add_more") { await ctx.answerCbQuery(); await ctx.reply("Введите <b>название карты</b>:", { parse_mode: "HTML", ...Markup.keyboard([[BTN_BACK]]).resize().oneTime() }); ctx.wizard.state.sub = "credit_name"; return; }
    if (ctx.callbackQuery?.data === "next_step") { await ctx.answerCbQuery(); await askShortDeposit(ctx); return ctx.wizard.next(); }
    if (ctx.callbackQuery?.data === "back_credit") { await ctx.answerCbQuery(); ctx.wizard.selectStep(3); return reAskDebitCards(ctx); }
    const text = ctx.message?.text?.trim();
    if (text === BTN_BACK) { ctx.wizard.selectStep(3); return reAskDebitCards(ctx); }
    if (text === "⏭ Пропустить") { await askShortDeposit(ctx); return ctx.wizard.next(); }
    if (sub === "credit_name") { ctx.wizard.state.tempName = text; ctx.wizard.state.sub = "credit_limit"; await ctx.reply(`Введите <b>кредитный лимит</b> карты "${text}":`, { parse_mode: "HTML", ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime() }); return; }
    if (sub === "credit_limit") {
      if (text === "❌ Отмена") { ctx.wizard.state.sub = "credit_name"; await ctx.reply("Ввод карты отменён. Введите <b>название карты</b> или пропустите:", { parse_mode: "HTML", ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]]).resize().oneTime() }); return; }
      const amount = parseAmount(text);
      if (amount === null) { await ctx.reply("Введите корректную сумму:"); return; }
      ctx.wizard.state.tempLimit = amount;
      ctx.wizard.state.sub = "credit_debt";
      await ctx.reply(`Введите <b>текущий долг</b> по карте "${ctx.wizard.state.tempName}" (0 если нет):`, { parse_mode: "HTML", ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime() });
      return;
    }
    if (sub === "credit_debt") {
      if (text === "❌ Отмена") { ctx.wizard.state.sub = "credit_name"; await ctx.reply("Ввод карты отменён. Введите <b>название карты</b> или пропустите:", { parse_mode: "HTML", ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]]).resize().oneTime() }); return; }
      const amount = parseAmount(text);
      if (amount === null) { await ctx.reply("Введите корректную сумму (или 0):"); return; }
      d.creditCards.push({ name: ctx.wizard.state.tempName, creditLimit: ctx.wizard.state.tempLimit, balance: amount });
      ctx.wizard.state.sub = "credit_name";
      await ctx.reply(`✅ Кредитная карта "${ctx.wizard.state.tempName}": лимит ${money(ctx.wizard.state.tempLimit)}, долг ${money(amount)}`, Markup.inlineKeyboard([Markup.button.callback("➕ Добавить ещё", "add_more"), Markup.button.callback("▶️ Далее", "next_step"), Markup.button.callback("⬅️ Назад", "back_credit")]));
    }
  }

  async function processShortDeposits(ctx) {
    const d = ctx.wizard.state.data;
    const sub = ctx.wizard.state.sub;
    if (ctx.callbackQuery?.data === "add_more") { await ctx.answerCbQuery(); await ctx.reply("Введите <b>название вклада</b>:", { parse_mode: "HTML", ...Markup.keyboard([[BTN_BACK]]).resize().oneTime() }); ctx.wizard.state.sub = "short_name"; return; }
    if (ctx.callbackQuery?.data === "next_step") { await ctx.answerCbQuery(); await askLongDeposit(ctx); return ctx.wizard.next(); }
    if (ctx.callbackQuery?.data === "back_short") { await ctx.answerCbQuery(); ctx.wizard.selectStep(4); return reAskCreditCards(ctx); }
    const text = ctx.message?.text?.trim();
    if (text === BTN_BACK) { ctx.wizard.selectStep(4); return reAskCreditCards(ctx); }
    if (text === "⏭ Пропустить") { await askLongDeposit(ctx); return ctx.wizard.next(); }
    if (sub === "short_name") { ctx.wizard.state.tempName = text; ctx.wizard.state.sub = "short_balance"; await ctx.reply(`Введите <b>остаток</b> на вкладе "${text}":`, { parse_mode: "HTML", ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime() }); return; }
    if (sub === "short_balance") {
      if (text === "❌ Отмена") { ctx.wizard.state.sub = "short_name"; await ctx.reply("Ввод вклада отменён. Введите <b>название</b> или пропустите:", { parse_mode: "HTML", ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]]).resize().oneTime() }); return; }
      const amount = parseAmount(text);
      if (amount === null) { await ctx.reply("Введите корректную сумму:"); return; }
      d.shortDeposits.push({ name: ctx.wizard.state.tempName, balance: amount });
      ctx.wizard.state.sub = "short_name";
      await ctx.reply(`✅ Вклад "${ctx.wizard.state.tempName}": ${money(amount)}`, Markup.inlineKeyboard([Markup.button.callback("➕ Добавить ещё", "add_more"), Markup.button.callback("▶️ Далее", "next_step"), Markup.button.callback("⬅️ Назад", "back_short")]));
    }
  }

  async function processLongDeposits(ctx) {
    const d = ctx.wizard.state.data;
    const sub = ctx.wizard.state.sub;
    if (ctx.callbackQuery?.data === "add_more") { await ctx.answerCbQuery(); await ctx.reply("Введите <b>название вклада</b>:", { parse_mode: "HTML", ...Markup.keyboard([[BTN_BACK]]).resize().oneTime() }); ctx.wizard.state.sub = "long_name"; return; }
    if (ctx.callbackQuery?.data === "next_step") { await ctx.answerCbQuery(); await askFixedExpensesFn(ctx); return ctx.wizard.next(); }
    if (ctx.callbackQuery?.data === "back_long") { await ctx.answerCbQuery(); ctx.wizard.selectStep(5); return reAskShortDeposits(ctx); }
    const text = ctx.message?.text?.trim();
    if (text === BTN_BACK) { ctx.wizard.selectStep(5); return reAskShortDeposits(ctx); }
    if (text === "⏭ Пропустить") { await askFixedExpensesFn(ctx); return ctx.wizard.next(); }
    if (sub === "long_name") { ctx.wizard.state.tempName = text; ctx.wizard.state.sub = "long_balance"; await ctx.reply(`Введите <b>остаток</b> на вкладе "${text}":`, { parse_mode: "HTML", ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime() }); return; }
    if (sub === "long_balance") {
      if (text === "❌ Отмена") { ctx.wizard.state.sub = "long_name"; await ctx.reply("Ввод вклада отменён. Введите <b>название</b> или пропустите:", { parse_mode: "HTML", ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]]).resize().oneTime() }); return; }
      const amount = parseAmount(text);
      if (amount === null) { await ctx.reply("Введите корректную сумму:"); return; }
      d.longDeposits.push({ name: ctx.wizard.state.tempName, balance: amount });
      ctx.wizard.state.sub = "long_name";
      await ctx.reply(`✅ Вклад "${ctx.wizard.state.tempName}": ${money(amount)}`, Markup.inlineKeyboard([Markup.button.callback("➕ Добавить ещё", "add_more"), Markup.button.callback("▶️ Далее", "next_step"), Markup.button.callback("⬅️ Назад", "back_long")]));
    }
  }

  return {
    askCash, reAskCash, processCash,
    processDebitCards, reAskDebitCards,
    processCreditCards, reAskCreditCards,
    processShortDeposits, reAskShortDeposits,
    processLongDeposits, reAskLongDeposits,
  };
}

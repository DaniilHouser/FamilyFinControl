import { Scenes, Markup } from "telegraf";
import { familyRepo } from "../../db/repositories/family.js";
import { userRepo } from "../../db/repositories/user.js";
import { accountRepo } from "../../db/repositories/account.js";
import { expenseRepo } from "../../db/repositories/expense.js";
import { parseAmount, money } from "../helpers.js";
import { mainMenuKeyboard } from "../keyboards.js";

const FIXED_CATEGORIES = [
  { key: "rent", label: "Аренда" },
  { key: "credit", label: "Кредит" },
  { key: "insurance", label: "Страховки" },
  { key: "phone", label: "Телефон" },
  { key: "internet", label: "Интернет" },
  { key: "other_fixed", label: "Прочее (фикс.)" },
];

const VARIABLE_CATEGORIES = [
  { key: "utilities", label: "Коммуналка" },
  { key: "credit_cards", label: "Кредитные карты" },
  { key: "other_variable", label: "Прочее (перем.)" },
];

const BTN_BACK = "⬅️ Назад";
const BTN_NEXT = "▶️ Далее";

function initWizardState(ctx) {
  if (!ctx.wizard.state.data) {
    ctx.wizard.state.data = {
      firstName: "",
      lastName: "",
      cash: 0,
      debitCards: [],
      creditCards: [],
      shortDeposits: [],
      longDeposits: [],
      fixedExpenses: [],
      variableExpenses: [],
    };
  }
  if (!ctx.wizard.state.sub) {
    ctx.wizard.state.sub = null;
  }
}

// Step 0: Name
async function askName(ctx) {
  initWizardState(ctx);
  const tgFirst = ctx.from.first_name || "";
  const tgLast = ctx.from.last_name || "";
  if (tgFirst || tgLast) {
    await ctx.reply(
      `👋 Добро пожаловать! Давайте начнём регистрацию.\n\nВаше имя в Telegram: <b>${tgFirst} ${tgLast}</b>\nИспользовать его?`,
      {
        parse_mode: "HTML",
        ...Markup.inlineKeyboard([
          Markup.button.callback("✅ Да", "use_tg_name"),
          Markup.button.callback("✏️ Ввести другое", "enter_name"),
        ]),
      },
    );
  } else {
    await ctx.reply("👋 Добро пожаловать! Введите ваше <b>Имя Фамилию</b>:", {
      parse_mode: "HTML",
    });
  }
  return ctx.wizard.next();
}

// Step 1: Process name
async function processName(ctx) {
  initWizardState(ctx);
  const d = ctx.wizard.state.data;

  if (ctx.callbackQuery?.data === "use_tg_name") {
    d.firstName = ctx.from.first_name || "";
    d.lastName = ctx.from.last_name || "";
    await ctx.answerCbQuery();
    await ctx.reply(`Отлично, ${d.firstName}! Переходим к финансам.`);
    await askCash(ctx);
    return ctx.wizard.next();
  }

  if (ctx.callbackQuery?.data === "enter_name") {
    await ctx.answerCbQuery();
    await ctx.reply("Введите <b>Имя Фамилию</b>:", { parse_mode: "HTML" });
    return;
  }

  const text = ctx.message?.text?.trim();
  if (text === BTN_BACK) {
    ctx.wizard.selectStep(0);
    return askName(ctx);
  }
  if (text === BTN_NEXT) {
    await ctx.reply(`Оставляем: ${d.firstName} ${d.lastName}.`);
    await askCash(ctx);
    return ctx.wizard.next();
  }
  if (!text) {
    await ctx.reply("Пожалуйста, введите <b>Имя Фамилию</b>:", {
      parse_mode: "HTML",
    });
    return;
  }

  const parts = text.split(/\s+/);
  d.firstName = parts[0];
  d.lastName = parts.slice(1).join(" ") || "";

  await ctx.reply(`Приятно познакомиться, ${d.firstName}!`);
  await askCash(ctx);
  return ctx.wizard.next();
}

function reAskName(ctx) {
  const d = ctx.wizard.state.data;
  const full = [d.firstName, d.lastName].filter(Boolean).join(" ") || "—";
  return ctx.reply(`✏️ <b>Имя</b>. Сейчас: ${full}\nВведите новое или нажмите "${BTN_NEXT}" чтобы оставить:`, {
    parse_mode: "HTML",
    ...Markup.keyboard([[BTN_NEXT], [BTN_BACK]])
      .resize()
      .oneTime(),
  });
}

async function askCash(ctx) {
  await ctx.reply("💵 Введите сумму <b>наличных</b> (или 0):", {
    parse_mode: "HTML",
    ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]])
      .resize()
      .oneTime(),
  });
}

// Step 2: Process cash
async function processCash(ctx) {
  initWizardState(ctx);
  const d = ctx.wizard.state.data;
  const text = ctx.message?.text?.trim();

  if (text === BTN_BACK) {
    ctx.wizard.selectStep(1);
    return reAskName(ctx);
  }
  if (text === BTN_NEXT) {
    await ctx.reply(`Оставляем наличные: ${money(d.cash)}.`);
    await ctx.reply(
      "💳 Введите <b>название карты</b> (например: BofA, Chase):",
      {
        parse_mode: "HTML",
        ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]])
          .resize()
          .oneTime(),
      },
    );
    ctx.wizard.state.sub = "debit_name";
    return ctx.wizard.next();
  }
  if (text === "⏭ Пропустить") {
    d.cash = 0;
  } else {
    const amount = parseAmount(text);
    if (amount === null) {
      await ctx.reply("Введите корректную сумму (число):");
      return;
    }
    d.cash = amount;
  }

  await ctx.reply(
    `💵 Наличные: ${money(d.cash)}\n\n💳 Теперь добавим <b>дебетовые карты</b>.\nВведите <b>название карты</b> (например: BofA, Chase):`,
    {
      parse_mode: "HTML",
      ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]])
        .resize()
        .oneTime(),
    },
  );
  ctx.wizard.state.sub = "debit_name";
  return ctx.wizard.next();
}

function reAskCash(ctx) {
  const d = ctx.wizard.state.data;
  return ctx.reply(
    `✏️ <b>Наличные</b>. Сейчас: ${money(d.cash)}\nВведите новую сумму или нажмите "${BTN_NEXT}":`,
    {
      parse_mode: "HTML",
      ...Markup.keyboard([[BTN_NEXT], [BTN_BACK]])
        .resize()
        .oneTime(),
    },
  );
}

// Step 3: Debit cards loop
async function processDebitCards(ctx) {
  initWizardState(ctx);
  const d = ctx.wizard.state.data;
  const sub = ctx.wizard.state.sub;

  if (ctx.callbackQuery?.data === "add_more") {
    await ctx.answerCbQuery();
    await ctx.reply("Введите <b>название карты</b>:", {
      parse_mode: "HTML",
      ...Markup.keyboard([[BTN_BACK]]).resize().oneTime(),
    });
    ctx.wizard.state.sub = "debit_name";
    return;
  }

  if (ctx.callbackQuery?.data === "next_step") {
    await ctx.answerCbQuery();
    await askCreditCard(ctx);
    return ctx.wizard.next();
  }

  if (ctx.callbackQuery?.data === "back_debit") {
    await ctx.answerCbQuery();
    ctx.wizard.selectStep(2);
    return reAskCash(ctx);
  }

  const text = ctx.message?.text?.trim();
  if (text === BTN_BACK) {
    ctx.wizard.selectStep(2);
    return reAskCash(ctx);
  }
  if (text === "⏭ Пропустить") {
    await askCreditCard(ctx);
    return ctx.wizard.next();
  }

  if (sub === "debit_name") {
    ctx.wizard.state.tempName = text;
    ctx.wizard.state.sub = "debit_balance";
    await ctx.reply(`Введите <b>остаток</b> на карте "${text}":`, {
      parse_mode: "HTML",
    });
    return;
  }

  if (sub === "debit_balance") {
    const amount = parseAmount(text);
    if (amount === null) {
      await ctx.reply("Введите корректную сумму:");
      return;
    }
    d.debitCards.push({ name: ctx.wizard.state.tempName, balance: amount });
    ctx.wizard.state.sub = "debit_name";
    await ctx.reply(
      `✅ Карта "${ctx.wizard.state.tempName}" добавлена: ${money(amount)}`,
      Markup.inlineKeyboard([
        Markup.button.callback("➕ Добавить ещё", "add_more"),
        Markup.button.callback("▶️ Далее", "next_step"),
        Markup.button.callback("⬅️ Назад", "back_debit"),
      ]),
    );
    return;
  }
}

function reAskDebitCards(ctx) {
  const d = ctx.wizard.state.data;
  const list =
    d.debitCards.length > 0
      ? d.debitCards.map((c) => `${c.name} (${money(c.balance)})`).join(", ")
      : "пока нет";
  return ctx.reply(
    `✏️ <b>Дебетовые карты</b>. Сейчас: ${list}\nДобавить ещё или перейти дальше:`,
    {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([
        Markup.button.callback("➕ Добавить ещё", "add_more"),
        Markup.button.callback("▶️ Далее", "next_step"),
        Markup.button.callback("⬅️ Назад", "back_debit"),
      ]),
    },
  );
}

async function askCreditCard(ctx) {
  await ctx.reply(
    "🏦 Добавим <b>кредитные карты</b>.\nВведите <b>название карты</b>:",
    {
      parse_mode: "HTML",
      ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]])
        .resize()
        .oneTime(),
    },
  );
  ctx.wizard.state.sub = "credit_name";
}

// Step 4: Credit cards loop
async function processCreditCards(ctx) {
  initWizardState(ctx);
  const d = ctx.wizard.state.data;
  const sub = ctx.wizard.state.sub;

  if (ctx.callbackQuery?.data === "add_more") {
    await ctx.answerCbQuery();
    await ctx.reply("Введите <b>название карты</b>:", {
      parse_mode: "HTML",
      ...Markup.keyboard([[BTN_BACK]]).resize().oneTime(),
    });
    ctx.wizard.state.sub = "credit_name";
    return;
  }

  if (ctx.callbackQuery?.data === "next_step") {
    await ctx.answerCbQuery();
    await askShortDeposit(ctx);
    return ctx.wizard.next();
  }

  if (ctx.callbackQuery?.data === "back_credit") {
    await ctx.answerCbQuery();
    ctx.wizard.selectStep(3);
    return reAskDebitCards(ctx);
  }

  const text = ctx.message?.text?.trim();
  if (text === BTN_BACK) {
    ctx.wizard.selectStep(3);
    return reAskDebitCards(ctx);
  }
  if (text === "⏭ Пропустить") {
    await askShortDeposit(ctx);
    return ctx.wizard.next();
  }

  if (sub === "credit_name") {
    ctx.wizard.state.tempName = text;
    ctx.wizard.state.sub = "credit_limit";
    await ctx.reply(`Введите <b>кредитный лимит</b> карты "${text}":`, {
      parse_mode: "HTML",
    });
    return;
  }

  if (sub === "credit_limit") {
    const amount = parseAmount(text);
    if (amount === null) {
      await ctx.reply("Введите корректную сумму:");
      return;
    }
    ctx.wizard.state.tempLimit = amount;
    ctx.wizard.state.sub = "credit_debt";
    await ctx.reply(
      `Введите <b>текущий долг</b> по карте "${ctx.wizard.state.tempName}" (0 если нет):`,
      { parse_mode: "HTML" },
    );
    return;
  }

  if (sub === "credit_debt") {
    const amount = parseAmount(text);
    if (amount === null) {
      await ctx.reply("Введите корректную сумму (или 0):");
      return;
    }
    d.creditCards.push({
      name: ctx.wizard.state.tempName,
      creditLimit: ctx.wizard.state.tempLimit,
      balance: amount,
    });
    ctx.wizard.state.sub = "credit_name";
    await ctx.reply(
      `✅ Кредитная карта "${ctx.wizard.state.tempName}": лимит ${money(ctx.wizard.state.tempLimit)}, долг ${money(amount)}`,
      Markup.inlineKeyboard([
        Markup.button.callback("➕ Добавить ещё", "add_more"),
        Markup.button.callback("▶️ Далее", "next_step"),
        Markup.button.callback("⬅️ Назад", "back_credit"),
      ]),
    );
    return;
  }
}

function reAskCreditCards(ctx) {
  const d = ctx.wizard.state.data;
  const list =
    d.creditCards.length > 0
      ? d.creditCards
          .map((c) => `${c.name} (${money(c.balance)} / ${money(c.creditLimit)})`)
          .join(", ")
      : "пока нет";
  return ctx.reply(
    `✏️ <b>Кредитные карты</b>. Сейчас: ${list}\nДобавить ещё или перейти дальше:`,
    {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([
        Markup.button.callback("➕ Добавить ещё", "add_more"),
        Markup.button.callback("▶️ Далее", "next_step"),
        Markup.button.callback("⬅️ Назад", "back_credit"),
      ]),
    },
  );
}

async function askShortDeposit(ctx) {
  await ctx.reply(
    "📈 Добавим <b>краткосрочные вклады</b> (с которых можно снимать).\nВведите <b>название</b>:",
    {
      parse_mode: "HTML",
      ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]])
        .resize()
        .oneTime(),
    },
  );
  ctx.wizard.state.sub = "short_name";
}

// Step 5: Short deposits loop
async function processShortDeposits(ctx) {
  initWizardState(ctx);
  const d = ctx.wizard.state.data;
  const sub = ctx.wizard.state.sub;

  if (ctx.callbackQuery?.data === "add_more") {
    await ctx.answerCbQuery();
    await ctx.reply("Введите <b>название вклада</b>:", {
      parse_mode: "HTML",
      ...Markup.keyboard([[BTN_BACK]]).resize().oneTime(),
    });
    ctx.wizard.state.sub = "short_name";
    return;
  }

  if (ctx.callbackQuery?.data === "next_step") {
    await ctx.answerCbQuery();
    await askLongDeposit(ctx);
    return ctx.wizard.next();
  }

  if (ctx.callbackQuery?.data === "back_short") {
    await ctx.answerCbQuery();
    ctx.wizard.selectStep(4);
    return reAskCreditCards(ctx);
  }

  const text = ctx.message?.text?.trim();
  if (text === BTN_BACK) {
    ctx.wizard.selectStep(4);
    return reAskCreditCards(ctx);
  }
  if (text === "⏭ Пропустить") {
    await askLongDeposit(ctx);
    return ctx.wizard.next();
  }

  if (sub === "short_name") {
    ctx.wizard.state.tempName = text;
    ctx.wizard.state.sub = "short_balance";
    await ctx.reply(`Введите <b>остаток</b> на вкладе "${text}":`, {
      parse_mode: "HTML",
    });
    return;
  }

  if (sub === "short_balance") {
    const amount = parseAmount(text);
    if (amount === null) {
      await ctx.reply("Введите корректную сумму:");
      return;
    }
    d.shortDeposits.push({ name: ctx.wizard.state.tempName, balance: amount });
    ctx.wizard.state.sub = "short_name";
    await ctx.reply(
      `✅ Вклад "${ctx.wizard.state.tempName}": ${money(amount)}`,
      Markup.inlineKeyboard([
        Markup.button.callback("➕ Добавить ещё", "add_more"),
        Markup.button.callback("▶️ Далее", "next_step"),
        Markup.button.callback("⬅️ Назад", "back_short"),
      ]),
    );
    return;
  }
}

function reAskShortDeposits(ctx) {
  const d = ctx.wizard.state.data;
  const list =
    d.shortDeposits.length > 0
      ? d.shortDeposits.map((s) => `${s.name} (${money(s.balance)})`).join(", ")
      : "пока нет";
  return ctx.reply(
    `✏️ <b>Краткосрочные вклады</b>. Сейчас: ${list}\nДобавить ещё или перейти дальше:`,
    {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([
        Markup.button.callback("➕ Добавить ещё", "add_more"),
        Markup.button.callback("▶️ Далее", "next_step"),
        Markup.button.callback("⬅️ Назад", "back_short"),
      ]),
    },
  );
}

async function askLongDeposit(ctx) {
  await ctx.reply(
    "🔒 Добавим <b>долгосрочные вклады</b> (только пополнение).\nВведите <b>название</b>:",
    {
      parse_mode: "HTML",
      ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]])
        .resize()
        .oneTime(),
    },
  );
  ctx.wizard.state.sub = "long_name";
}

// Step 6: Long deposits loop
async function processLongDeposits(ctx) {
  initWizardState(ctx);
  const d = ctx.wizard.state.data;
  const sub = ctx.wizard.state.sub;

  if (ctx.callbackQuery?.data === "add_more") {
    await ctx.answerCbQuery();
    await ctx.reply("Введите <b>название вклада</b>:", {
      parse_mode: "HTML",
      ...Markup.keyboard([[BTN_BACK]]).resize().oneTime(),
    });
    ctx.wizard.state.sub = "long_name";
    return;
  }

  if (ctx.callbackQuery?.data === "next_step") {
    await ctx.answerCbQuery();
    await askFixedExpenses(ctx);
    return ctx.wizard.next();
  }

  if (ctx.callbackQuery?.data === "back_long") {
    await ctx.answerCbQuery();
    ctx.wizard.selectStep(5);
    return reAskShortDeposits(ctx);
  }

  const text = ctx.message?.text?.trim();
  if (text === BTN_BACK) {
    ctx.wizard.selectStep(5);
    return reAskShortDeposits(ctx);
  }
  if (text === "⏭ Пропустить") {
    await askFixedExpenses(ctx);
    return ctx.wizard.next();
  }

  if (sub === "long_name") {
    ctx.wizard.state.tempName = text;
    ctx.wizard.state.sub = "long_balance";
    await ctx.reply(`Введите <b>остаток</b> на вкладе "${text}":`, {
      parse_mode: "HTML",
    });
    return;
  }

  if (sub === "long_balance") {
    const amount = parseAmount(text);
    if (amount === null) {
      await ctx.reply("Введите корректную сумму:");
      return;
    }
    d.longDeposits.push({ name: ctx.wizard.state.tempName, balance: amount });
    ctx.wizard.state.sub = "long_name";
    await ctx.reply(
      `✅ Вклад "${ctx.wizard.state.tempName}": ${money(amount)}`,
      Markup.inlineKeyboard([
        Markup.button.callback("➕ Добавить ещё", "add_more"),
        Markup.button.callback("▶️ Далее", "next_step"),
        Markup.button.callback("⬅️ Назад", "back_long"),
      ]),
    );
    return;
  }
}

function reAskLongDeposits(ctx) {
  const d = ctx.wizard.state.data;
  const list =
    d.longDeposits.length > 0
      ? d.longDeposits.map((s) => `${s.name} (${money(s.balance)})`).join(", ")
      : "пока нет";
  return ctx.reply(
    `✏️ <b>Долгосрочные вклады</b>. Сейчас: ${list}\nДобавить ещё или перейти дальше:`,
    {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([
        Markup.button.callback("➕ Добавить ещё", "add_more"),
        Markup.button.callback("▶️ Далее", "next_step"),
        Markup.button.callback("⬅️ Назад", "back_long"),
      ]),
    },
  );
}

async function askFixedExpenses(ctx) {
  ctx.wizard.state.expIdx = 0;
  const cat = FIXED_CATEGORIES[0];
  await ctx.reply(
    `📋 <b>Фиксированные ежемесячные расходы</b>\n\nВведите сумму для "<b>${cat.label}</b>" (или 0):`,
    {
      parse_mode: "HTML",
      ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]])
        .resize()
        .oneTime(),
    },
  );
  ctx.wizard.state.sub = "fixed";
}

// Step 7: Fixed expenses
async function processFixedExpenses(ctx) {
  initWizardState(ctx);
  const d = ctx.wizard.state.data;
  const text = ctx.message?.text?.trim();

  if (text === BTN_BACK) {
    ctx.wizard.selectStep(6);
    return reAskLongDeposits(ctx);
  }
  if (text === BTN_NEXT) {
    await askVariableExpenses(ctx);
    return ctx.wizard.next();
  }
  if (text === "⏭ Пропустить") {
    await askVariableExpenses(ctx);
    return ctx.wizard.next();
  }

  const amount = parseAmount(text) ?? 0;
  const idx = ctx.wizard.state.expIdx ?? 0;
  const cat = FIXED_CATEGORIES[idx];

  if (cat) {
    if (amount > 0) {
      d.fixedExpenses.push({ category: cat.key, name: cat.label, amount });
    }
    const nextIdx = idx + 1;
    if (nextIdx < FIXED_CATEGORIES.length) {
      ctx.wizard.state.expIdx = nextIdx;
      const next = FIXED_CATEGORIES[nextIdx];
      await ctx.reply(`Сумма для "<b>${next.label}</b>" (или 0):`, {
        parse_mode: "HTML",
        ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]])
          .resize()
          .oneTime(),
      });
      return;
    }
  }

  await askVariableExpenses(ctx);
  return ctx.wizard.next();
}

function reAskFixedExpenses(ctx) {
  const d = ctx.wizard.state.data;
  const total = d.fixedExpenses.reduce((s, e) => s + e.amount, 0);
  const list =
    d.fixedExpenses.length > 0
      ? d.fixedExpenses.map((e) => `${e.name}: ${money(e.amount)}`).join(", ")
      : "пока нет";
  return ctx.reply(
    `✏️ <b>Фиксированные расходы</b>. Сейчас: ${list} (всего ${money(total)})\nНажмите "${BTN_NEXT}" чтобы оставить или "${BTN_BACK}" к долгосрочным вкладам:`,
    {
      parse_mode: "HTML",
      ...Markup.keyboard([[BTN_NEXT], [BTN_BACK]])
        .resize()
        .oneTime(),
    },
  );
}

async function askVariableExpenses(ctx) {
  ctx.wizard.state.expIdx = 0;
  const cat = VARIABLE_CATEGORIES[0];
  await ctx.reply(
    `📋 <b>Переменные ежемесячные расходы</b>\n\nВведите примерную сумму для "<b>${cat.label}</b>" (или 0):`,
    {
      parse_mode: "HTML",
      ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]])
        .resize()
        .oneTime(),
    },
  );
  ctx.wizard.state.sub = "variable";
}

// Step 8: Variable expenses
async function processVariableExpenses(ctx) {
  initWizardState(ctx);
  const d = ctx.wizard.state.data;
  const text = ctx.message?.text?.trim();

  if (text === BTN_BACK) {
    ctx.wizard.selectStep(7);
    return reAskFixedExpenses(ctx);
  }
  if (text === "⏭ Пропустить") {
    return await showSummaryAndSave(ctx);
  }

  const amount = parseAmount(text) ?? 0;
  const idx = ctx.wizard.state.expIdx ?? 0;
  const cat = VARIABLE_CATEGORIES[idx];

  if (cat) {
    if (amount > 0) {
      d.variableExpenses.push({ category: cat.key, name: cat.label, amount });
    }
    const nextIdx = idx + 1;
    if (nextIdx < VARIABLE_CATEGORIES.length) {
      ctx.wizard.state.expIdx = nextIdx;
      const next = VARIABLE_CATEGORIES[nextIdx];
      await ctx.reply(`Примерная сумма для "<b>${next.label}</b>" (или 0):`, {
        parse_mode: "HTML",
        ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]])
          .resize()
          .oneTime(),
      });
      return;
    }
  }

  return await showSummaryAndSave(ctx);
}

async function showSummaryAndSave(ctx) {
  const d = ctx.wizard.state.data;

  const familyId = familyRepo.create(`${d.firstName}'s Family`);

  userRepo.create({
    telegramId: ctx.from.id,
    familyId,
    firstName: d.firstName,
    lastName: d.lastName,
  });

  if (d.cash > 0) {
    accountRepo.create({
      familyId,
      type: "cash",
      name: "Наличные",
      balance: d.cash,
    });
  }

  for (const card of d.debitCards) {
    accountRepo.create({
      familyId,
      type: "debit_card",
      name: card.name,
      balance: card.balance,
    });
  }

  for (const card of d.creditCards) {
    accountRepo.create({
      familyId,
      type: "credit_card",
      name: card.name,
      balance: card.balance,
      creditLimit: card.creditLimit,
    });
  }

  for (const dep of d.shortDeposits) {
    accountRepo.create({
      familyId,
      type: "short_deposit",
      name: dep.name,
      balance: dep.balance,
    });
  }

  for (const dep of d.longDeposits) {
    accountRepo.create({
      familyId,
      type: "long_deposit",
      name: dep.name,
      balance: dep.balance,
    });
  }

  for (const exp of d.fixedExpenses) {
    expenseRepo.create({
      familyId,
      kind: "fixed",
      category: exp.category,
      name: exp.name,
      amount: exp.amount,
    });
  }

  for (const exp of d.variableExpenses) {
    expenseRepo.create({
      familyId,
      kind: "variable",
      category: exp.category,
      name: exp.name,
      amount: exp.amount,
    });
  }

  let summary = "✅ <b>Регистрация завершена!</b>\n\n";
  summary += `👤 ${d.firstName} ${d.lastName}\n`;
  if (d.cash > 0) summary += `💵 Наличные: ${money(d.cash)}\n`;
  if (d.debitCards.length) {
    summary += `💳 Дебетовые карты: ${d.debitCards.map((c) => `${c.name} (${money(c.balance)})`).join(", ")}\n`;
  }
  if (d.creditCards.length) {
    summary += `🏦 Кредитные карты: ${d.creditCards.map((c) => `${c.name} (долг ${money(c.balance)}, лимит ${money(c.creditLimit)})`).join(", ")}\n`;
  }
  if (d.shortDeposits.length) {
    summary += `📈 Краткосрочные: ${d.shortDeposits.map((dep) => `${dep.name} (${money(dep.balance)})`).join(", ")}\n`;
  }
  if (d.longDeposits.length) {
    summary += `🔒 Долгосрочные: ${d.longDeposits.map((dep) => `${dep.name} (${money(dep.balance)})`).join(", ")}\n`;
  }

  const fixedTotal = d.fixedExpenses.reduce((s, e) => s + e.amount, 0);
  const varTotal = d.variableExpenses.reduce((s, e) => s + e.amount, 0);
  if (fixedTotal > 0) summary += `📋 Фикс. расходы: ${money(fixedTotal)}\n`;
  if (varTotal > 0) summary += `📋 Перем. расходы: ${money(varTotal)}\n`;

  await ctx.reply(summary, { parse_mode: "HTML" });
  await ctx.reply("Используйте меню для навигации:", mainMenuKeyboard());
  return ctx.scene.leave();
}

export const registrationWizard = new Scenes.WizardScene(
  "registration",
  askName,
  processName,
  processCash,
  processDebitCards,
  processCreditCards,
  processShortDeposits,
  processLongDeposits,
  processFixedExpenses,
  processVariableExpenses,
);

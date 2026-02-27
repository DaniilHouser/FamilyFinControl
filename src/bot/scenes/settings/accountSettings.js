import { Markup } from "telegraf";
import { financeService, assertOwnership } from "../../../services/finance.js";
import { accountTypeLabel, money, parseAmount, sendOrEdit } from "../../helpers.js";
import { ACCOUNT_TYPES } from "../../constants.js";

function getUser(ctx) {
  return financeService.getUserByTelegramId(ctx.from.id);
}

function formatAccountLine(acc) {
  if (acc.type === "credit_card") {
    const available = (acc.credit_limit || 0) - acc.balance;
    return `  ${acc.name}: долг ${money(acc.balance)} (лимит ${money(acc.credit_limit)}, доступно ${money(available)})`;
  }
  return `  ${acc.name}: ${money(acc.balance)}`;
}

export async function showAccountList(ctx, familyId, edit = false) {
  const accounts = financeService.getAccountsByFamily(familyId);
  let text = "💳 <b>Ваши счета</b>\n\n";
  if (!accounts.length) {
    text += "<i>Нет счетов</i>";
  } else {
    const grouped = {};
    for (const acc of accounts) {
      if (!grouped[acc.type]) grouped[acc.type] = [];
      grouped[acc.type].push(acc);
    }
    for (const [type, accs] of Object.entries(grouped)) {
      text += `<b>${accountTypeLabel(type)}</b>\n`;
      text += accs.map(formatAccountLine).join("\n") + "\n\n";
    }
  }
  const buttons = accounts.map((acc) => [
    Markup.button.callback(`${accountTypeLabel(acc.type)} ${acc.name}`, `sa_${acc.id}`),
  ]);
  buttons.push([Markup.button.callback("➕ Добавить счёт", "sa_add")]);
  buttons.push([Markup.button.callback("⬅️ Назад", "sm_back")]);
  await sendOrEdit(ctx, text, { parse_mode: "HTML", ...Markup.inlineKeyboard(buttons) }, edit);
}

async function showAccountDetail(ctx, accountId) {
  const user = getUser(ctx);
  if (!user) return;
  const acc = financeService.getAccountById(accountId);
  if (!acc) return;
  try { assertOwnership(acc, user.family_id); } catch { return; }
  let text = `<b>${accountTypeLabel(acc.type)}</b>\n\n`;
  text += `📝 Название: <b>${acc.name}</b>\n`;
  if (acc.type === "credit_card") {
    text += `💰 Долг: <b>${money(acc.balance)}</b>\n`;
    text += `🏦 Лимит: <b>${money(acc.credit_limit)}</b>\n`;
    const available = (acc.credit_limit || 0) - acc.balance;
    text += `📊 Доступно: <b>${money(available)}</b>\n`;
  } else {
    text += `💰 Баланс: <b>${money(acc.balance)}</b>\n`;
  }
  const buttons = [
    [Markup.button.callback("✏️ Название", `se_name_${acc.id}`), Markup.button.callback("💰 Баланс", `se_bal_${acc.id}`)],
  ];
  if (acc.type === "credit_card") {
    buttons.push([Markup.button.callback("🏦 Кредитный лимит", `se_lim_${acc.id}`)]);
  }
  buttons.push([Markup.button.callback("🗑 Удалить", `se_del_${acc.id}`), Markup.button.callback("⬅️ Назад", "sa_list")]);
  await ctx.editMessageText(text, { parse_mode: "HTML", ...Markup.inlineKeyboard(buttons) });
}

export function registerAccountActions(scene) {
  scene.action("sa_list", async (ctx) => {
    await ctx.answerCbQuery();
    ctx.scene.state.step = null;
    const user = getUser(ctx);
    if (!user) return ctx.scene.leave();
    await showAccountList(ctx, user.family_id, true);
  });

  scene.action(/^sa_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    await showAccountDetail(ctx, Number(ctx.match[1]));
  });

  scene.action(/^se_name_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const accountId = Number(ctx.match[1]);
    const acc = financeService.getAccountById(accountId);
    if (!acc) return;
    ctx.scene.state.step = "edit_acc_name";
    ctx.scene.state.editId = accountId;
    await ctx.reply(`Текущее название: <b>${acc.name}</b>\nВведите новое название:`, { parse_mode: "HTML", ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime() });
  });

  scene.action(/^se_bal_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const accountId = Number(ctx.match[1]);
    const acc = financeService.getAccountById(accountId);
    if (!acc) return;
    ctx.scene.state.step = "edit_acc_balance";
    ctx.scene.state.editId = accountId;
    const label = acc.type === "credit_card" ? "долг" : "баланс";
    await ctx.reply(`Текущий ${label}: <b>${money(acc.balance)}</b>\nВведите новое значение:`, { parse_mode: "HTML", ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime() });
  });

  scene.action(/^se_lim_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const accountId = Number(ctx.match[1]);
    const acc = financeService.getAccountById(accountId);
    if (!acc) return;
    ctx.scene.state.step = "edit_acc_limit";
    ctx.scene.state.editId = accountId;
    await ctx.reply(`Текущий лимит: <b>${money(acc.credit_limit)}</b>\nВведите новый лимит:`, { parse_mode: "HTML", ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime() });
  });

  scene.action(/^se_del_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const accountId = Number(ctx.match[1]);
    const acc = financeService.getAccountById(accountId);
    if (!acc) return;
    await ctx.editMessageText(`🗑 Удалить счёт «<b>${acc.name}</b>» (${accountTypeLabel(acc.type)})?\n\n⚠️ Это действие нельзя отменить.`, {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([[Markup.button.callback("✅ Да, удалить", `se_delok_${accountId}`)], [Markup.button.callback("❌ Отмена", `sa_${accountId}`)]]),
    });
  });

  scene.action(/^se_delok_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery("Счёт удалён");
    const accId = Number(ctx.match[1]);
    const user = getUser(ctx);
    if (!user) return ctx.scene.leave();
    const acc = financeService.getAccountById(accId);
    try { assertOwnership(acc, user.family_id); } catch { return; }
    financeService.deleteAccount(accId);
    ctx.scene.state.step = null;
    await showAccountList(ctx, user.family_id, true);
  });

  scene.action("sa_add", async (ctx) => {
    await ctx.answerCbQuery();
    const buttons = ACCOUNT_TYPES.map((t) => [Markup.button.callback(t.label, `sa_type_${t.type}`)]);
    buttons.push([Markup.button.callback("⬅️ Назад", "sa_list")]);
    await ctx.editMessageText("➕ <b>Новый счёт</b>\n\nВыберите тип:", { parse_mode: "HTML", ...Markup.inlineKeyboard(buttons) });
  });

  scene.action(/^sa_type_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const type = ctx.match[1];
    ctx.scene.state.step = "add_acc_name";
    ctx.scene.state.newAccount = { type };
    await ctx.reply(`Введите <b>название</b> для нового счёта (${accountTypeLabel(type)}):`, { parse_mode: "HTML", ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime() });
  });
}

export function handleAccountMessage(ctx, text, user) {
  const { step } = ctx.scene.state;

  if (step === "edit_acc_name") {
    const id = ctx.scene.state.editId;
    const acc = financeService.getAccountById(id);
    if (!acc) return false;
    if (text !== acc.name && financeService.accountNameExists(user.family_id, text)) {
      ctx.reply("⚠️ Счёт с таким названием уже существует. Введите другое:");
      return true;
    }
    financeService.updateAccount(id, { name: text });
    ctx.scene.state.step = null;
    ctx.reply(`✅ Название изменено на «<b>${text}</b>»`, { parse_mode: "HTML" }).then(() => showAccountList(ctx, user.family_id));
    return true;
  }

  if (step === "edit_acc_balance") {
    const amount = parseAmount(text);
    if (amount === null) { ctx.reply("Введите корректную сумму:"); return true; }
    financeService.updateAccountBalance(ctx.scene.state.editId, amount);
    ctx.scene.state.step = null;
    ctx.reply(`✅ Баланс обновлён: <b>${money(amount)}</b>`, { parse_mode: "HTML" }).then(() => showAccountList(ctx, user.family_id));
    return true;
  }

  if (step === "edit_acc_limit") {
    const amount = parseAmount(text);
    if (amount === null) { ctx.reply("Введите корректную сумму:"); return true; }
    financeService.updateAccount(ctx.scene.state.editId, { creditLimit: amount });
    ctx.scene.state.step = null;
    ctx.reply(`✅ Лимит обновлён: <b>${money(amount)}</b>`, { parse_mode: "HTML" }).then(() => showAccountList(ctx, user.family_id));
    return true;
  }

  if (step === "add_acc_name") {
    if (financeService.accountNameExists(user.family_id, text)) {
      ctx.reply("⚠️ Счёт с таким названием уже существует. Введите другое:");
      return true;
    }
    ctx.scene.state.newAccount.name = text;
    ctx.scene.state.step = "add_acc_balance";
    const label = ctx.scene.state.newAccount.type === "credit_card" ? "текущий долг" : "баланс";
    ctx.reply(`Введите <b>${label}</b>:`, { parse_mode: "HTML", ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime() });
    return true;
  }

  if (step === "add_acc_balance") {
    const amount = parseAmount(text);
    if (amount === null) { ctx.reply("Введите корректную сумму:"); return true; }
    ctx.scene.state.newAccount.balance = amount;
    if (ctx.scene.state.newAccount.type === "credit_card") {
      ctx.scene.state.step = "add_acc_limit";
      ctx.reply("Введите <b>кредитный лимит</b>:", { parse_mode: "HTML", ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime() });
      return true;
    }
    const na = ctx.scene.state.newAccount;
    financeService.createAccount({ familyId: user.family_id, type: na.type, name: na.name, balance: na.balance });
    ctx.scene.state.step = null;
    ctx.reply(`✅ Счёт «<b>${na.name}</b>» создан!`, { parse_mode: "HTML" }).then(() => showAccountList(ctx, user.family_id));
    return true;
  }

  if (step === "add_acc_limit") {
    const amount = parseAmount(text);
    if (amount === null) { ctx.reply("Введите корректную сумму:"); return true; }
    const na = ctx.scene.state.newAccount;
    financeService.createAccount({ familyId: user.family_id, type: na.type, name: na.name, balance: na.balance, creditLimit: amount });
    ctx.scene.state.step = null;
    ctx.reply(`✅ Кредитная карта «<b>${na.name}</b>» создана!`, { parse_mode: "HTML" }).then(() => showAccountList(ctx, user.family_id));
    return true;
  }

  return false;
}

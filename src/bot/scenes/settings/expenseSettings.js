import { Markup } from "telegraf";
import { financeService, assertOwnership } from "../../../services/finance.js";
import { money, parseAmount, sendOrEdit } from "../../helpers.js";
import { KIND_LABELS } from "../../constants.js";

function getUser(ctx) {
  return financeService.getUserByTelegramId(ctx.from.id);
}

export async function showExpenseList(ctx, familyId, edit = false) {
  const expenses = financeService.getExpensesByFamily(familyId);
  let text = "📋 <b>Ежемесячные расходы</b>\n\n";
  if (!expenses.length) {
    text += "<i>Нет расходов</i>";
  } else {
    const grouped = { fixed: [], variable: [] };
    for (const exp of expenses) { (grouped[exp.kind] || []).push(exp); }
    for (const kind of ["fixed", "variable"]) {
      const items = grouped[kind];
      if (!items.length) continue;
      const total = items.reduce((s, e) => s + e.amount, 0);
      text += `<b>${KIND_LABELS[kind]}</b> (${money(total)})\n`;
      for (const exp of items) { text += `  ${exp.name}: ${money(exp.amount)}\n`; }
      text += "\n";
    }
  }
  const buttons = expenses.map((exp) => [
    Markup.button.callback(`${exp.kind === "fixed" ? "📌" : "📊"} ${exp.name} — ${money(exp.amount)}`, `sx_${exp.id}`),
  ]);
  buttons.push([Markup.button.callback("➕ Добавить расход", "sx_add")]);
  buttons.push([Markup.button.callback("⬅️ Назад", "sm_back")]);
  await sendOrEdit(ctx, text, { parse_mode: "HTML", ...Markup.inlineKeyboard(buttons) }, edit);
}

async function showExpenseDetail(ctx, expenseId) {
  const user = getUser(ctx);
  if (!user) return;
  const exp = financeService.getExpenseById(expenseId);
  if (!exp) return;
  try { assertOwnership(exp, user.family_id); } catch { return; }
  let text = `${exp.kind === "fixed" ? "📌" : "📊"} <b>${KIND_LABELS[exp.kind]}</b>\n\n`;
  text += `📝 Название: <b>${exp.name}</b>\n`;
  text += `💰 Сумма: <b>${money(exp.amount)}</b>\n`;
  text += `🏷 Категория: <b>${exp.category}</b>\n`;
  const buttons = [
    [Markup.button.callback("✏️ Название", `sxe_name_${exp.id}`), Markup.button.callback("💰 Сумма", `sxe_amt_${exp.id}`)],
    [Markup.button.callback("🗑 Удалить", `sxe_del_${exp.id}`), Markup.button.callback("⬅️ Назад", "sx_list")],
  ];
  await ctx.editMessageText(text, { parse_mode: "HTML", ...Markup.inlineKeyboard(buttons) });
}

export function registerExpenseActions(scene) {
  scene.action("sx_list", async (ctx) => {
    await ctx.answerCbQuery();
    ctx.scene.state.step = null;
    const user = getUser(ctx);
    if (!user) return ctx.scene.leave();
    await showExpenseList(ctx, user.family_id, true);
  });

  scene.action(/^sx_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    await showExpenseDetail(ctx, Number(ctx.match[1]));
  });

  scene.action(/^sxe_name_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const expenseId = Number(ctx.match[1]);
    const exp = financeService.getExpenseById(expenseId);
    if (!exp) return;
    ctx.scene.state.step = "edit_exp_name";
    ctx.scene.state.editId = expenseId;
    await ctx.reply(`Текущее название: <b>${exp.name}</b>\nВведите новое название:`, { parse_mode: "HTML", ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime() });
  });

  scene.action(/^sxe_amt_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const expenseId = Number(ctx.match[1]);
    const exp = financeService.getExpenseById(expenseId);
    if (!exp) return;
    ctx.scene.state.step = "edit_exp_amount";
    ctx.scene.state.editId = expenseId;
    await ctx.reply(`Текущая сумма: <b>${money(exp.amount)}</b>\nВведите новую сумму:`, { parse_mode: "HTML", ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime() });
  });

  scene.action(/^sxe_del_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const expenseId = Number(ctx.match[1]);
    const exp = financeService.getExpenseById(expenseId);
    if (!exp) return;
    await ctx.editMessageText(`🗑 Удалить расход «<b>${exp.name}</b>» (${money(exp.amount)})?\n\n⚠️ Это действие нельзя отменить.`, {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([[Markup.button.callback("✅ Да, удалить", `sxe_dok_${expenseId}`)], [Markup.button.callback("❌ Отмена", `sx_${expenseId}`)]]),
    });
  });

  scene.action(/^sxe_dok_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery("Расход удалён");
    const expId = Number(ctx.match[1]);
    const user = getUser(ctx);
    if (!user) return ctx.scene.leave();
    const exp = financeService.getExpenseById(expId);
    try { assertOwnership(exp, user.family_id); } catch { return; }
    financeService.deleteExpense(expId);
    ctx.scene.state.step = null;
    await showExpenseList(ctx, user.family_id, true);
  });

  scene.action("sx_add", async (ctx) => {
    await ctx.answerCbQuery();
    await ctx.editMessageText("➕ <b>Новый ежемесячный расход</b>\n\nВыберите тип:", {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([
        [Markup.button.callback("📌 Фиксированный", "sx_kind_fixed")],
        [Markup.button.callback("📊 Переменный", "sx_kind_variable")],
        [Markup.button.callback("⬅️ Назад", "sx_list")],
      ]),
    });
  });

  scene.action(/^sx_kind_(fixed|variable)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const kind = ctx.match[1];
    ctx.scene.state.newExpense = { kind };
    const scope = kind === "fixed" ? "fixed_expense" : "variable_expense";
    const user = getUser(ctx);
    if (!user) return ctx.scene.leave();
    const categories = financeService.getCategoriesByScope(user.family_id, scope);
    const buttons = categories.map((c) => [Markup.button.callback(c.label, `sx_cat_${c.key}`)]);
    buttons.push([Markup.button.callback("⬅️ Назад", "sx_add")]);
    await ctx.editMessageText("Выберите <b>категорию</b>:", { parse_mode: "HTML", ...Markup.inlineKeyboard(buttons) });
  });

  scene.action(/^sx_cat_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const categoryKey = ctx.match[1];
    const kind = ctx.scene.state.newExpense.kind;
    const scope = kind === "fixed" ? "fixed_expense" : "variable_expense";
    const user = getUser(ctx);
    if (!user) return ctx.scene.leave();
    const categories = financeService.getCategoriesByScope(user.family_id, scope);
    const cat = categories.find((c) => c.key === categoryKey);
    if (!cat) return;
    ctx.scene.state.newExpense.category = cat.key;
    ctx.scene.state.newExpense.name = cat.label;
    ctx.scene.state.step = "add_exp_amount";
    await ctx.reply(`Введите <b>сумму</b> для «${cat.label}»:`, { parse_mode: "HTML", ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime() });
  });
}

export function handleExpenseMessage(ctx, text, user) {
  const { step } = ctx.scene.state;

  if (step === "edit_exp_name") {
    financeService.updateExpense(ctx.scene.state.editId, { name: text });
    ctx.scene.state.step = null;
    ctx.reply(`✅ Название изменено на «<b>${text}</b>»`, { parse_mode: "HTML" }).then(() => showExpenseList(ctx, user.family_id));
    return true;
  }

  if (step === "edit_exp_amount") {
    const amount = parseAmount(text);
    if (amount === null) { ctx.reply("Введите корректную сумму:"); return true; }
    financeService.updateExpense(ctx.scene.state.editId, { amount });
    ctx.scene.state.step = null;
    ctx.reply(`✅ Сумма обновлена: <b>${money(amount)}</b>`, { parse_mode: "HTML" }).then(() => showExpenseList(ctx, user.family_id));
    return true;
  }

  if (step === "add_exp_amount") {
    const amount = parseAmount(text);
    if (amount === null) { ctx.reply("Введите корректную сумму:"); return true; }
    const ne = ctx.scene.state.newExpense;
    financeService.createExpense({ familyId: user.family_id, kind: ne.kind, category: ne.category, name: ne.name, amount });
    ctx.scene.state.step = null;
    ctx.reply(`✅ Расход «<b>${ne.name}</b>» (${money(amount)}) добавлен!`, { parse_mode: "HTML" }).then(() => showExpenseList(ctx, user.family_id));
    return true;
  }

  return false;
}

import { Markup } from "telegraf";
import { parseAmount, money } from "../../helpers.js";
import { financeService } from "../../../services/finance.js";
import { BTN_BACK, BTN_NEXT } from "../../constants.js";

export function createExpenseSteps({ reAskLongDepositsFn, showSummaryAndSaveFn }) {
  async function askFixedExpenses(ctx) {
    const fixedCats = financeService.getDefaultCategories("fixed_expense");
    ctx.wizard.state.fixedCats = fixedCats;
    ctx.wizard.state.expIdx = 0;
    if (!fixedCats.length) { await askVariableExpenses(ctx); return; }
    const cat = fixedCats[0];
    await ctx.reply(`📋 <b>Фиксированные ежемесячные расходы</b>\n\nВведите сумму для "<b>${cat.label}</b>" (или 0):`, {
      parse_mode: "HTML", ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]]).resize().oneTime(),
    });
    ctx.wizard.state.sub = "fixed";
  }

  function reAskFixedExpenses(ctx) {
    const d = ctx.wizard.state.data;
    const total = d.fixedExpenses.reduce((s, e) => s + e.amount, 0);
    const list = d.fixedExpenses.length > 0 ? d.fixedExpenses.map((e) => `${e.name}: ${money(e.amount)}`).join(", ") : "пока нет";
    return ctx.reply(`✏️ <b>Фиксированные расходы</b>. Сейчас: ${list} (всего ${money(total)})\nНажмите "${BTN_NEXT}" чтобы оставить или "${BTN_BACK}" к долгосрочным вкладам:`, {
      parse_mode: "HTML", ...Markup.keyboard([[BTN_NEXT], [BTN_BACK]]).resize().oneTime(),
    });
  }

  async function askVariableExpenses(ctx) {
    const varCats = financeService.getDefaultCategories("variable_expense");
    ctx.wizard.state.varCats = varCats;
    ctx.wizard.state.expIdx = 0;
    if (!varCats.length) { return await showSummaryAndSaveFn(ctx); }
    const cat = varCats[0];
    await ctx.reply(`📋 <b>Переменные ежемесячные расходы</b>\n\nВведите примерную сумму для "<b>${cat.label}</b>" (или 0):`, {
      parse_mode: "HTML", ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]]).resize().oneTime(),
    });
    ctx.wizard.state.sub = "variable";
  }

  async function processFixedExpenses(ctx) {
    const d = ctx.wizard.state.data;
    const text = ctx.message?.text?.trim();
    if (text === BTN_BACK) { ctx.wizard.selectStep(6); return reAskLongDepositsFn(ctx); }
    if (text === BTN_NEXT || text === "⏭ Пропустить") { await askVariableExpenses(ctx); return ctx.wizard.next(); }
    const amount = parseAmount(text) ?? 0;
    const idx = ctx.wizard.state.expIdx ?? 0;
    const fixedCats = ctx.wizard.state.fixedCats || [];
    const cat = fixedCats[idx];
    if (cat) {
      if (amount > 0) d.fixedExpenses.push({ category: cat.key, name: cat.label, amount });
      const nextIdx = idx + 1;
      if (nextIdx < fixedCats.length) {
        ctx.wizard.state.expIdx = nextIdx;
        await ctx.reply(`Сумма для "<b>${fixedCats[nextIdx].label}</b>" (или 0):`, {
          parse_mode: "HTML", ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]]).resize().oneTime(),
        });
        return;
      }
    }
    await askVariableExpenses(ctx);
    return ctx.wizard.next();
  }

  async function processVariableExpenses(ctx) {
    const d = ctx.wizard.state.data;
    const text = ctx.message?.text?.trim();
    if (text === BTN_BACK) { ctx.wizard.selectStep(7); return reAskFixedExpenses(ctx); }
    if (text === "⏭ Пропустить") { return await showSummaryAndSaveFn(ctx); }
    const amount = parseAmount(text) ?? 0;
    const idx = ctx.wizard.state.expIdx ?? 0;
    const varCats = ctx.wizard.state.varCats || [];
    const cat = varCats[idx];
    if (cat) {
      if (amount > 0) d.variableExpenses.push({ category: cat.key, name: cat.label, amount });
      const nextIdx = idx + 1;
      if (nextIdx < varCats.length) {
        ctx.wizard.state.expIdx = nextIdx;
        await ctx.reply(`Примерная сумма для "<b>${varCats[nextIdx].label}</b>" (или 0):`, {
          parse_mode: "HTML", ...Markup.keyboard([["⏭ Пропустить"], [BTN_BACK]]).resize().oneTime(),
        });
        return;
      }
    }
    return await showSummaryAndSaveFn(ctx);
  }

  return { askFixedExpenses, processFixedExpenses, askVariableExpenses, processVariableExpenses };
}

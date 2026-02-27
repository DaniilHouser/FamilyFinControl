import { financeService } from "../../../services/finance.js";
import { money } from "../../helpers.js";
import { mainMenuKeyboard } from "../../keyboards.js";

export async function showSummaryAndSave(ctx) {
  const d = ctx.wizard.state.data;
  financeService.createRegistration(ctx, d);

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
  await ctx.reply("Используйте меню для навигации:", mainMenuKeyboard(ctx.from.id));
  return ctx.scene.leave();
}

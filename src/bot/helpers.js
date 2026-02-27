import { config } from "../config.js";

const ACCOUNT_TYPE_LABELS = {
  cash: "💵 Наличные",
  debit_card: "💳 Дебетовая карта",
  credit_card: "🏦 Кредитная карта",
  short_deposit: "📈 Краткосрочный вклад",
  long_deposit: "🔒 Долгосрочный вклад",
};

export function accountTypeLabel(type) {
  return ACCOUNT_TYPE_LABELS[type] || type;
}

export function money(amount) {
  return `${config.currency}${Number(amount).toFixed(2)}`;
}

export function isAdmin(telegramId) {
  return config.adminIds.includes(telegramId);
}

export async function sendOrEdit(ctx, text, opts, edit = false) {
  if (edit) await ctx.editMessageText(text, opts);
  else await ctx.reply(text, opts);
}

export function formatDashboard(data) {
  let text = "📊 <b>Dashboard</b>\n\n";

  const grouped = {};
  for (const acc of data.accounts) {
    if (!grouped[acc.type]) grouped[acc.type] = [];
    grouped[acc.type].push(acc);
  }

  for (const [type, accounts] of Object.entries(grouped)) {
    text += `<b>${accountTypeLabel(type)}</b>\n`;
    for (const acc of accounts) {
      if (type === "credit_card") {
        const available = (acc.credit_limit || 0) - acc.balance;
        text += `  ${acc.name}: долг ${money(acc.balance)} (лимит ${money(acc.credit_limit)}, доступно ${money(available)})\n`;
      } else {
        text += `  ${acc.name}: ${money(acc.balance)}\n`;
      }
    }
    text += "\n";
  }

  text += `<b>Ликвидный баланс:</b> ${money(data.liquidBalance)}\n`;
  text += `<b>Обязательные расходы:</b> ${money(data.monthlyObligations)}\n`;
  text += `  Фиксированные: ${money(data.fixedTotal)}\n`;
  text += `  Переменные: ${money(data.variableTotal)}\n\n`;
  text += `<b>Доступно на месяц:</b> ${money(data.availableMonthly)}\n`;
  text += `<b>Бюджет на день:</b> ${money(data.dailyBudget)}\n`;
  text += `<b>Потрачено в этом месяце:</b> ${money(data.spentThisMonth)}\n`;
  text += `<b>Доступно сегодня:</b> ${money(data.availableToday)}\n`;
  text += `\n<i>День ${data.dayOfMonth} из ${data.daysInMonth}</i>`;

  return text;
}

export function formatTransaction(t) {
  const icon = t.type === "income" ? "💰" : "💸";
  const sign = t.type === "income" ? "+" : "-";
  const date = t.created_at.slice(0, 16).replace("T", " ");
  let line = `${icon} ${sign}${money(t.amount)} — ${t.account_name}`;
  if (t.category) line += ` [${t.category}]`;
  if (t.description) line += `\n   ${t.description}`;
  line += `\n   <i>${date}</i>`;
  return line;
}

export function parseAmount(text) {
  if (!text) return null;
  const num = parseFloat(text.replace(",", ".").replace(/\s/g, ""));
  if (isNaN(num) || num < 0) return null;
  return Math.round(num * 100) / 100;
}

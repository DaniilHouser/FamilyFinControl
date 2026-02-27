import { Markup } from "telegraf";
import { money, isAdmin } from "./helpers.js";

export const MAIN_MENU_LABELS = {
  dashboard: "📊 Dashboard",
  income: "💰 Доход",
  expense: "💸 Расход",
  history: "📋 История",
  settings: "⚙️ Настройки",
  admin: "🛡 Админ-панель",
};

export function mainMenuKeyboard(telegramId) {
  const rows = [
    [MAIN_MENU_LABELS.dashboard],
    [MAIN_MENU_LABELS.income, MAIN_MENU_LABELS.expense],
    [MAIN_MENU_LABELS.history, MAIN_MENU_LABELS.settings],
  ];
  if (telegramId && isAdmin(telegramId)) {
    rows.push([MAIN_MENU_LABELS.admin]);
  }
  return Markup.keyboard(rows).resize();
}

export function accountButtons(accounts) {
  const buttons = accounts.map((a) =>
    Markup.button.callback(`${a.name} (${money(a.balance)})`, `acc_${a.id}`),
  );
  const rows = [];
  for (let i = 0; i < buttons.length; i += 2) {
    rows.push(buttons.slice(i, i + 2));
  }
  rows.push([Markup.button.callback("❌ Отмена", "cancel")]);
  return Markup.inlineKeyboard(rows);
}

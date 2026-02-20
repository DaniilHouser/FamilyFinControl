import { Markup } from "telegraf";

export const MAIN_MENU_LABELS = {
  dashboard: "📊 Dashboard",
  income: "💰 Доход",
  expense: "💸 Расход",
  history: "📋 История",
  settings: "⚙️ Настройки",
};

export function mainMenuKeyboard() {
  return Markup.keyboard([
    [MAIN_MENU_LABELS.dashboard],
    [MAIN_MENU_LABELS.income, MAIN_MENU_LABELS.expense],
    [MAIN_MENU_LABELS.history, MAIN_MENU_LABELS.settings],
  ]).resize();
}

export function skipKeyboard() {
  return Markup.keyboard([["⏭ Пропустить"]])
    .resize()
    .oneTime();
}

export function addMoreKeyboard() {
  return Markup.inline_keyboard
    ? Markup.inlineKeyboard([
        Markup.button.callback("➕ Добавить ещё", "add_more"),
        Markup.button.callback("▶️ Далее", "next_step"),
      ])
    : Markup.inlineKeyboard([
        Markup.button.callback("➕ Добавить ещё", "add_more"),
        Markup.button.callback("▶️ Далее", "next_step"),
      ]);
}

export function confirmKeyboard() {
  return Markup.inlineKeyboard([
    Markup.button.callback("✅ Подтвердить", "confirm"),
    Markup.button.callback("❌ Отмена", "cancel"),
  ]);
}

export function accountButtons(accounts) {
  const buttons = accounts.map((a) =>
    Markup.button.callback(
      `${a.name} ($${a.balance.toFixed(2)})`,
      `acc_${a.id}`,
    ),
  );
  const rows = [];
  for (let i = 0; i < buttons.length; i += 2) {
    rows.push(buttons.slice(i, i + 2));
  }
  rows.push([Markup.button.callback("❌ Отмена", "cancel")]);
  return Markup.inlineKeyboard(rows);
}

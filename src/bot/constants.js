export const ACCOUNT_TYPE_LABELS = {
  cash: "💵 Наличные",
  debit_card: "💳 Дебетовая карта",
  credit_card: "🏦 Кредитная карта",
  short_deposit: "📈 Краткосрочный вклад",
  long_deposit: "🔒 Долгосрочный вклад",
};

export const ACCOUNT_TYPES = [
  { type: "cash", label: ACCOUNT_TYPE_LABELS.cash },
  { type: "debit_card", label: ACCOUNT_TYPE_LABELS.debit_card },
  { type: "credit_card", label: ACCOUNT_TYPE_LABELS.credit_card },
  { type: "short_deposit", label: ACCOUNT_TYPE_LABELS.short_deposit },
  { type: "long_deposit", label: ACCOUNT_TYPE_LABELS.long_deposit },
];

export const BTN_BACK = "⬅️ Назад";
export const BTN_NEXT = "▶️ Далее";
export const BTN_CANCEL = "❌ Отмена";
export const BTN_SKIP = "⏭ Пропустить";

export const KIND_LABELS = {
  fixed: "📌 Фиксированные",
  variable: "📊 Переменные",
};

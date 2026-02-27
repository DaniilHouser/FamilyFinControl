import { createTransactionWizard } from "./transactionWizardFactory.js";
import { money } from "../helpers.js";

export const incomeScene = createTransactionWizard("income", {
  type: "income",
  icon: "💰",
  categoryScope: "income_source",
  buildConfirmText(s, account) {
    return `💰 <b>Подтвердите доход:</b>\n\nИсточник: ${s.category}\nСчёт: ${account.name}\nСумма: ${money(s.amount)}\nОписание: ${s.description || "—"}`;
  },
});

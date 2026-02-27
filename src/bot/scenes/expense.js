import { createTransactionWizard } from "./transactionWizardFactory.js";
import { money } from "../helpers.js";

export const expenseScene = createTransactionWizard("expense", {
  type: "expense",
  icon: "💸",
  categoryScope: "expense",
  buildConfirmText(s, account) {
    let warning = "";
    if (account.type === "credit_card") {
      const newDebt = account.balance + s.amount;
      if (newDebt > (account.credit_limit || 0)) {
        warning = "\n⚠️ Внимание: расход превысит кредитный лимит!";
      }
    } else if (account.balance < s.amount) {
      warning = "\n⚠️ Внимание: на счёте недостаточно средств!";
    }
    return `💸 <b>Подтвердите расход:</b>\n\nСчёт: ${account.name}\nСумма: ${money(s.amount)}\nКатегория: ${s.category}\nОписание: ${s.description || "—"}${warning}`;
  },
});

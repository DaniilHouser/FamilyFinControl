import { accountRepo } from "../db/repositories/account.js";
import { expenseRepo } from "../db/repositories/expense.js";
import { transactionRepo } from "../db/repositories/transaction.js";

export const financeService = {
  getDashboard(familyId) {
    const accounts = accountRepo.findByFamily(familyId);
    const fixedTotal = expenseRepo.sumByKind(familyId, "fixed");
    const variableTotal = expenseRepo.sumByKind(familyId, "variable");

    const liquidBalance = accounts
      .filter((a) => ["cash", "debit_card", "short_deposit"].includes(a.type))
      .reduce((sum, a) => sum + a.balance, 0);

    const totalBalance = accounts.reduce((sum, a) => {
      if (a.type === "credit_card") return sum;
      return sum + a.balance;
    }, 0);

    const monthlyObligations = fixedTotal + variableTotal;
    const availableMonthly = liquidBalance - monthlyObligations;

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const dayOfMonth = now.getDate();
    const daysInMonth = new Date(year, month, 0).getDate();

    const spentThisMonth = transactionRepo.monthlyExpenses(
      familyId,
      year,
      month,
    );

    const dailyBudget = availableMonthly / daysInMonth;
    const idealSpent = dailyBudget * dayOfMonth;
    const availableToday = dailyBudget + (idealSpent - spentThisMonth);

    return {
      accounts,
      liquidBalance,
      totalBalance,
      fixedTotal,
      variableTotal,
      monthlyObligations,
      availableMonthly,
      dailyBudget,
      availableToday,
      spentThisMonth,
      dayOfMonth,
      daysInMonth,
    };
  },

  addIncome({ familyId, userId, accountId, amount, category, description }) {
    transactionRepo.create({
      familyId,
      userId,
      accountId,
      type: "income",
      amount,
      category,
      description,
    });
    accountRepo.adjustBalance(accountId, amount);
  },

  addExpense({ familyId, userId, accountId, amount, category, description }) {
    transactionRepo.create({
      familyId,
      userId,
      accountId,
      type: "expense",
      amount,
      category,
      description,
    });
    accountRepo.adjustBalance(accountId, -amount);
  },
};

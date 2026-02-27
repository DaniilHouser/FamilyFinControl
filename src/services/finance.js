import { accountRepo } from "../db/repositories/account.js";
import { expenseRepo } from "../db/repositories/expense.js";
import { transactionRepo } from "../db/repositories/transaction.js";
import { userRepo } from "../db/repositories/user.js";
import { familyRepo } from "../db/repositories/family.js";
import { categoryRepo } from "../db/repositories/category.js";
import { runTransaction } from "../db/index.js";

export function assertOwnership(entity, familyId) {
  if (!entity || entity.family_id !== familyId) {
    throw new Error("Access denied");
  }
}

export const financeService = {
  getUserByTelegramId(telegramId) {
    return userRepo.findByTelegramId(telegramId);
  },

  getAccountsByFamily(familyId) {
    return accountRepo.findByFamily(familyId);
  },

  getAccountById(id, familyId) {
    const acc = accountRepo.findById(id);
    if (familyId) assertOwnership(acc, familyId);
    return acc;
  },

  getCategoriesByScope(familyId, scope) {
    return categoryRepo.findByScope(familyId, scope);
  },

  getDefaultCategories(scope) {
    return categoryRepo.findDefaults(scope);
  },

  getDashboard(familyId) {
    const accounts = accountRepo.findByFamily(familyId);
    const fixedTotal = expenseRepo.sumByKind(familyId, "fixed");
    const variableTotal = expenseRepo.sumByKind(familyId, "variable");

    const liquidBalance = accounts
      .filter((a) => ["cash", "debit_card", "short_deposit"].includes(a.type))
      .reduce((sum, a) => sum + a.balance, 0);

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

  getHistory(familyId, limit, offset) {
    return transactionRepo.findByFamily(familyId, limit, offset);
  },

  countTransactions(familyId) {
    return transactionRepo.countByFamily(familyId);
  },

  addIncome({ familyId, userId, accountId, amount, category, description }) {
    runTransaction(() => {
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
    });
  },

  addExpense({ familyId, userId, accountId, amount, category, description }) {
    runTransaction(() => {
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
    });
  },

  createRegistration(ctx, data) {
    return runTransaction(() => {
      const familyId = familyRepo.create(`${data.firstName}'s Family`);

      userRepo.create({
        telegramId: ctx.from.id,
        familyId,
        firstName: data.firstName,
        lastName: data.lastName,
      });

      if (data.cash > 0) {
        accountRepo.create({ familyId, type: "cash", name: "Наличные", balance: data.cash });
      }
      for (const card of data.debitCards) {
        accountRepo.create({ familyId, type: "debit_card", name: card.name, balance: card.balance });
      }
      for (const card of data.creditCards) {
        accountRepo.create({ familyId, type: "credit_card", name: card.name, balance: card.balance, creditLimit: card.creditLimit });
      }
      for (const dep of data.shortDeposits) {
        accountRepo.create({ familyId, type: "short_deposit", name: dep.name, balance: dep.balance });
      }
      for (const dep of data.longDeposits) {
        accountRepo.create({ familyId, type: "long_deposit", name: dep.name, balance: dep.balance });
      }
      for (const exp of data.fixedExpenses) {
        expenseRepo.create({ familyId, kind: "fixed", category: exp.category, name: exp.name, amount: exp.amount });
      }
      for (const exp of data.variableExpenses) {
        expenseRepo.create({ familyId, kind: "variable", category: exp.category, name: exp.name, amount: exp.amount });
      }

      return familyId;
    });
  },

  createAccount(params) {
    return accountRepo.create(params);
  },

  updateAccount(id, data) {
    return accountRepo.update(id, data);
  },

  updateAccountBalance(id, balance) {
    return accountRepo.updateBalance(id, balance);
  },

  deleteAccount(id) {
    return accountRepo.delete(id);
  },

  accountNameExists(familyId, name) {
    return accountRepo.nameExists(familyId, name);
  },

  getExpensesByFamily(familyId) {
    return expenseRepo.findByFamily(familyId);
  },

  getExpenseById(id) {
    return expenseRepo.findById(id);
  },

  createExpense(params) {
    return expenseRepo.create(params);
  },

  updateExpense(id, data) {
    return expenseRepo.update(id, data);
  },

  deleteExpense(id) {
    return expenseRepo.delete(id);
  },
};

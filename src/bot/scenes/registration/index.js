import { Scenes } from "telegraf";
import { createNameSteps } from "./askName.js";
import { createAccountSteps } from "./askAccounts.js";
import { createExpenseSteps } from "./askExpenses.js";
import { showSummaryAndSave } from "./save.js";

const expenseSteps = createExpenseSteps({
  reAskLongDepositsFn: (ctx) => accountSteps.reAskLongDeposits(ctx),
  showSummaryAndSaveFn: showSummaryAndSave,
});

const accountSteps = createAccountSteps({
  reAskNameFn: (ctx) => nameSteps.reAskName(ctx),
  askFixedExpensesFn: expenseSteps.askFixedExpenses,
});

const nameSteps = createNameSteps(accountSteps.askCash);

export const registrationWizard = new Scenes.WizardScene(
  "registration",
  nameSteps.askName,
  nameSteps.processName,
  accountSteps.processCash,
  accountSteps.processDebitCards,
  accountSteps.processCreditCards,
  accountSteps.processShortDeposits,
  accountSteps.processLongDeposits,
  expenseSteps.processFixedExpenses,
  expenseSteps.processVariableExpenses,
);

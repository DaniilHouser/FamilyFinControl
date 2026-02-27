import { Markup } from "telegraf";
import { BTN_BACK, BTN_NEXT } from "../../constants.js";

export function createNameSteps(askCashFn) {
  function initWizardState(ctx) {
    if (!ctx.wizard.state.data) {
      ctx.wizard.state.data = {
        firstName: "", lastName: "",
        cash: 0, debitCards: [], creditCards: [],
        shortDeposits: [], longDeposits: [],
        fixedExpenses: [], variableExpenses: [],
      };
    }
    if (!ctx.wizard.state.sub) ctx.wizard.state.sub = null;
  }

  async function askName(ctx) {
    initWizardState(ctx);
    const tgFirst = ctx.from.first_name || "";
    const tgLast = ctx.from.last_name || "";
    if (tgFirst || tgLast) {
      await ctx.reply(
        `👋 Добро пожаловать! Давайте начнём регистрацию.\n\nВаше имя в Telegram: <b>${tgFirst} ${tgLast}</b>\nИспользовать его?`,
        {
          parse_mode: "HTML",
          ...Markup.inlineKeyboard([
            Markup.button.callback("✅ Да", "use_tg_name"),
            Markup.button.callback("✏️ Ввести другое", "enter_name"),
          ]),
        },
      );
    } else {
      await ctx.reply("👋 Добро пожаловать! Введите ваше <b>Имя Фамилию</b>:", { parse_mode: "HTML" });
    }
    return ctx.wizard.next();
  }

  function reAskName(ctx) {
    const d = ctx.wizard.state.data;
    const full = [d.firstName, d.lastName].filter(Boolean).join(" ") || "—";
    return ctx.reply(`✏️ <b>Имя</b>. Сейчас: ${full}\nВведите новое или нажмите "${BTN_NEXT}" чтобы оставить:`, {
      parse_mode: "HTML",
      ...Markup.keyboard([[BTN_NEXT], [BTN_BACK]]).resize().oneTime(),
    });
  }

  async function processName(ctx) {
    const d = ctx.wizard.state.data;

    if (ctx.callbackQuery?.data === "use_tg_name") {
      d.firstName = ctx.from.first_name || "";
      d.lastName = ctx.from.last_name || "";
      await ctx.answerCbQuery();
      await ctx.reply(`Отлично, ${d.firstName}! Переходим к финансам.`);
      await askCashFn(ctx);
      return ctx.wizard.next();
    }

    if (ctx.callbackQuery?.data === "enter_name") {
      await ctx.answerCbQuery();
      await ctx.reply("Введите <b>Имя Фамилию</b>:", { parse_mode: "HTML" });
      return;
    }

    const text = ctx.message?.text?.trim();
    if (text === BTN_BACK) {
      ctx.wizard.selectStep(0);
      return askName(ctx);
    }
    if (text === BTN_NEXT) {
      await ctx.reply(`Оставляем: ${d.firstName} ${d.lastName}.`);
      await askCashFn(ctx);
      return ctx.wizard.next();
    }
    if (!text) {
      await ctx.reply("Пожалуйста, введите <b>Имя Фамилию</b>:", { parse_mode: "HTML" });
      return;
    }

    const parts = text.split(/\s+/);
    d.firstName = parts[0];
    d.lastName = parts.slice(1).join(" ") || "";
    await ctx.reply(`Приятно познакомиться, ${d.firstName}!`);
    await askCashFn(ctx);
    return ctx.wizard.next();
  }

  return { askName, processName, reAskName };
}

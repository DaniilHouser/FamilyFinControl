import { Markup } from "telegraf";
import { adminService } from "../../../services/admin.js";
import { parseAmount } from "../../helpers.js";
import { sendOrEdit } from "../../helpers.js";

const SCOPE_LABELS = {
  income_source: "💰 Источники дохода",
  expense: "💸 Категории расходов",
  fixed_expense: "📌 Фикс. расходы",
  variable_expense: "📊 Перем. расходы",
};

const SCOPES = Object.keys(SCOPE_LABELS);

async function showCategoryList(ctx, edit = false) {
  const categories = adminService.getDefaultCategories();

  let text = "🏷 <b>Глобальные категории</b>\n\n";
  const grouped = {};
  for (const cat of categories) {
    if (!grouped[cat.scope]) grouped[cat.scope] = [];
    grouped[cat.scope].push(cat);
  }
  for (const scope of SCOPES) {
    const items = grouped[scope];
    if (!items?.length) continue;
    text += `<b>${SCOPE_LABELS[scope]}</b>\n`;
    items.forEach((c) => { text += `  ${c.label} (${c.key})\n`; });
    text += "\n";
  }

  const buttons = categories.map((c) => [
    Markup.button.callback(`${c.label}`, `adm_cat_${c.id}`),
  ]);
  buttons.push([Markup.button.callback("➕ Добавить категорию", "adm_cat_add")]);
  buttons.push([Markup.button.callback("⬅️ Назад", "adm_back")]);

  await sendOrEdit(ctx, text, { parse_mode: "HTML", ...Markup.inlineKeyboard(buttons) }, edit);
}

export function registerCategoryManagement(scene) {
  scene.action("adm_categories", async (ctx) => {
    await ctx.answerCbQuery();
    await showCategoryList(ctx, true);
  });

  scene.action(/^adm_cat_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const cat = adminService.getCategoryById(Number(ctx.match[1]));
    if (!cat) return;

    await ctx.editMessageText(
      `🏷 <b>${cat.label}</b>\n\nScope: ${SCOPE_LABELS[cat.scope] || cat.scope}\nKey: ${cat.key}`,
      {
        parse_mode: "HTML",
        ...Markup.inlineKeyboard([
          [Markup.button.callback("✏️ Изменить label", `adm_catedit_${cat.id}`)],
          [Markup.button.callback("🗑 Удалить", `adm_catdel_${cat.id}`)],
          [Markup.button.callback("⬅️ Назад", "adm_categories")],
        ]),
      },
    );
  });

  scene.action(/^adm_catedit_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    ctx.scene.state.step = "edit_cat_label";
    ctx.scene.state.editCatId = Number(ctx.match[1]);
    await ctx.reply("Введите новый label:", {
      ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime(),
    });
  });

  scene.action(/^adm_catdel_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery("Категория удалена");
    adminService.deleteCategory(Number(ctx.match[1]));
    await showCategoryList(ctx, true);
  });

  scene.action("adm_cat_add", async (ctx) => {
    await ctx.answerCbQuery();
    const buttons = SCOPES.map((s) => [
      Markup.button.callback(SCOPE_LABELS[s], `adm_catscope_${s}`),
    ]);
    buttons.push([Markup.button.callback("⬅️ Назад", "adm_categories")]);
    await ctx.editMessageText("Выберите <b>scope</b> для новой категории:", {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard(buttons),
    });
  });

  scene.action(/^adm_catscope_(.+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    ctx.scene.state.newCat = { scope: ctx.match[1] };
    ctx.scene.state.step = "add_cat_key";
    await ctx.reply("Введите <b>key</b> (латиница, snake_case):", {
      parse_mode: "HTML",
      ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime(),
    });
  });
}

export function handleCategoryMessage(ctx, text) {
  const { step } = ctx.scene.state;

  if (step === "edit_cat_label") {
    adminService.updateCategory(ctx.scene.state.editCatId, { label: text });
    ctx.scene.state.step = null;
    ctx.reply(`✅ Label обновлён на «${text}»`).then(() => showCategoryList(ctx));
    return true;
  }

  if (step === "add_cat_key") {
    ctx.scene.state.newCat.key = text;
    ctx.scene.state.step = "add_cat_label";
    ctx.reply("Введите <b>label</b> (отображаемое название):", { parse_mode: "HTML" });
    return true;
  }

  if (step === "add_cat_label") {
    const nc = ctx.scene.state.newCat;
    adminService.createCategory({ scope: nc.scope, key: nc.key, label: text });
    ctx.scene.state.step = null;
    ctx.reply(`✅ Категория «${text}» (${nc.key}) создана!`).then(() => showCategoryList(ctx));
    return true;
  }

  return false;
}

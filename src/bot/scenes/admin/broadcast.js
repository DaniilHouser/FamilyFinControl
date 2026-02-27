import { Markup } from "telegraf";
import { adminService } from "../../../services/admin.js";
import { userRepo } from "../../../db/repositories/user.js";

export function registerBroadcast(scene) {
  scene.action("adm_broadcast", async (ctx) => {
    await ctx.answerCbQuery();
    ctx.scene.state.step = "broadcast_text";
    const totalActive = userRepo.countAll();
    await ctx.reply(
      `📢 <b>Рассылка</b>\n\nВведите текст сообщения (поддержка HTML).\nПолучателей: ~${totalActive}`,
      {
        parse_mode: "HTML",
        ...Markup.keyboard([["❌ Отмена"]]).resize().oneTime(),
      },
    );
  });

  scene.action("broadcast_confirm", async (ctx) => {
    await ctx.answerCbQuery();
    const text = ctx.scene.state.broadcastText;
    if (!text) return;

    await ctx.editMessageText("📢 Отправка...");

    const result = await adminService.broadcastMessage(ctx.telegram, text);

    await ctx.editMessageText(
      `📢 <b>Рассылка завершена</b>\n\n✅ Отправлено: ${result.sent}\n❌ Ошибок: ${result.errors}`,
      {
        parse_mode: "HTML",
        ...Markup.inlineKeyboard([[Markup.button.callback("⬅️ Назад", "adm_back")]]),
      },
    );
  });

  scene.action("broadcast_cancel", async (ctx) => {
    await ctx.answerCbQuery();
    ctx.scene.state.step = null;
    ctx.scene.state.broadcastText = null;
  });
}

export function handleBroadcastMessage(ctx, text) {
  const { step } = ctx.scene.state;

  if (step === "broadcast_text") {
    ctx.scene.state.broadcastText = text;
    ctx.scene.state.step = null;
    ctx.reply(`📢 <b>Превью:</b>\n\n${text}\n\nОтправить?`, {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([
        [Markup.button.callback("✅ Отправить", "broadcast_confirm")],
        [Markup.button.callback("❌ Отмена", "broadcast_cancel")],
      ]),
    });
    return true;
  }

  return false;
}

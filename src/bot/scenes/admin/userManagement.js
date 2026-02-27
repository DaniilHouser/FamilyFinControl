import { Markup } from "telegraf";
import { adminService } from "../../../services/admin.js";
import { sendOrEdit } from "../../helpers.js";

const PAGE_SIZE = 10;

async function showUserList(ctx, offset = 0, edit = false) {
  const { users, total } = adminService.listUsers(PAGE_SIZE, offset);

  let text = `👥 <b>Пользователи</b> (${total})\n\n`;
  if (!users.length) {
    text += "<i>Нет пользователей</i>";
  } else {
    users.forEach((u, i) => {
      const status = u.blocked ? "🔴" : "🟢";
      text += `${offset + i + 1}. ${status} ${u.first_name} ${u.last_name || ""} [${u.telegram_id}]\n`;
    });
  }

  const buttons = users.map((u) => [
    Markup.button.callback(
      `${u.blocked ? "🔴" : "🟢"} ${u.first_name} ${u.last_name || ""}`,
      `adm_user_${u.id}`,
    ),
  ]);

  const nav = [];
  if (offset > 0) nav.push(Markup.button.callback("⬅️", `adm_users_${Math.max(0, offset - PAGE_SIZE)}`));
  if (offset + PAGE_SIZE < total) nav.push(Markup.button.callback("➡️", `adm_users_${offset + PAGE_SIZE}`));
  if (nav.length) buttons.push(nav);
  buttons.push([Markup.button.callback("⬅️ Назад", "adm_back")]);

  await sendOrEdit(ctx, text, { parse_mode: "HTML", ...Markup.inlineKeyboard(buttons) }, edit);
}

export function registerUserManagement(scene) {
  scene.action("adm_users", async (ctx) => {
    await ctx.answerCbQuery();
    await showUserList(ctx, 0, true);
  });

  scene.action(/^adm_users_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    await showUserList(ctx, Number(ctx.match[1]), true);
  });

  scene.action(/^adm_user_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const userId = Number(ctx.match[1]);
    const { users } = adminService.listUsers(100000, 0);
    const user = users.find((u) => u.id === userId);
    if (!user) return;

    const status = user.blocked ? "🔴 Заблокирован" : "🟢 Активен";
    const text = [
      `👤 <b>${user.first_name} ${user.last_name || ""}</b>\n`,
      `🆔 Telegram: ${user.telegram_id}`,
      `👨‍👩‍👧‍👦 Семья: ${user.family_name || "—"}`,
      `📅 Регистрация: ${user.created_at?.slice(0, 10) || "—"}`,
      `📊 Статус: ${status}`,
    ].join("\n");

    const toggleBtn = user.blocked
      ? Markup.button.callback("🟢 Разблокировать", `adm_unblock_${userId}`)
      : Markup.button.callback("🔴 Заблокировать", `adm_block_${userId}`);

    await ctx.editMessageText(text, {
      parse_mode: "HTML",
      ...Markup.inlineKeyboard([
        [toggleBtn],
        [Markup.button.callback("🗑 Удалить", `adm_delpre_${userId}`)],
        [Markup.button.callback("⬅️ Назад", "adm_users")],
      ]),
    });
  });

  scene.action(/^adm_block_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery("Пользователь заблокирован");
    adminService.blockUser(Number(ctx.match[1]));
    await showUserList(ctx, 0, true);
  });

  scene.action(/^adm_unblock_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery("Пользователь разблокирован");
    adminService.unblockUser(Number(ctx.match[1]));
    await showUserList(ctx, 0, true);
  });

  scene.action(/^adm_delpre_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery();
    const userId = Number(ctx.match[1]);
    await ctx.editMessageText(
      "🗑 <b>Вы уверены?</b>\n\nБудут удалены все данные пользователя и его семьи (если он единственный участник).",
      {
        parse_mode: "HTML",
        ...Markup.inlineKeyboard([
          [Markup.button.callback("✅ Да, удалить", `adm_delok_${userId}`)],
          [Markup.button.callback("❌ Отмена", `adm_user_${userId}`)],
        ]),
      },
    );
  });

  scene.action(/^adm_delok_(\d+)$/, async (ctx) => {
    await ctx.answerCbQuery("Пользователь удалён");
    adminService.deleteUser(Number(ctx.match[1]));
    await showUserList(ctx, 0, true);
  });
}

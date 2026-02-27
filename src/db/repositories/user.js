import { stmt } from "../index.js";

export const userRepo = {
  findByTelegramId(telegramId) {
    return stmt("SELECT * FROM users WHERE telegram_id = ?").get(telegramId);
  },

  create({ telegramId, familyId, firstName, lastName, role = "owner" }) {
    return stmt(
      "INSERT INTO users (telegram_id, family_id, first_name, last_name, role) VALUES (?, ?, ?, ?, ?)",
    ).run(telegramId, familyId, firstName, lastName, role).lastInsertRowid;
  },

  getFamilyId(telegramId) {
    const user = this.findByTelegramId(telegramId);
    return user?.family_id;
  },

  updateBlocked(id, blocked) {
    stmt("UPDATE users SET blocked = ? WHERE id = ?").run(blocked ? 1 : 0, id);
  },

  findAll(limit = 10, offset = 0) {
    return stmt(
      `SELECT u.*, f.name as family_name
       FROM users u LEFT JOIN families f ON f.id = u.family_id
       ORDER BY u.created_at DESC LIMIT ? OFFSET ?`,
    ).all(limit, offset);
  },

  countAll() {
    return stmt("SELECT COUNT(*) as count FROM users").get().count;
  },

  findById(id) {
    return stmt("SELECT * FROM users WHERE id = ?").get(id);
  },

  deleteById(id) {
    stmt("DELETE FROM users WHERE id = ?").run(id);
  },
};

import { getDb } from "../index.js";

export const userRepo = {
  findByTelegramId(telegramId) {
    return getDb()
      .prepare("SELECT * FROM users WHERE telegram_id = ?")
      .get(telegramId);
  },

  create({ telegramId, familyId, firstName, lastName, role = "owner" }) {
    const result = getDb()
      .prepare(
        "INSERT INTO users (telegram_id, family_id, first_name, last_name, role) VALUES (?, ?, ?, ?, ?)",
      )
      .run(telegramId, familyId, firstName, lastName, role);
    return result.lastInsertRowid;
  },

  getFamilyId(telegramId) {
    const user = this.findByTelegramId(telegramId);
    return user?.family_id;
  },
};

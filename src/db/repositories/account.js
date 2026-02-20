import { getDb } from "../index.js";

export const accountRepo = {
  create({ familyId, type, name, balance = 0, creditLimit = null }) {
    const result = getDb()
      .prepare(
        "INSERT INTO accounts (family_id, type, name, balance, credit_limit) VALUES (?, ?, ?, ?, ?)",
      )
      .run(familyId, type, name, balance, creditLimit);
    return result.lastInsertRowid;
  },

  findByFamily(familyId) {
    return getDb()
      .prepare("SELECT * FROM accounts WHERE family_id = ? ORDER BY type, name")
      .all(familyId);
  },

  findById(id) {
    return getDb().prepare("SELECT * FROM accounts WHERE id = ?").get(id);
  },

  updateBalance(id, newBalance) {
    getDb()
      .prepare("UPDATE accounts SET balance = ? WHERE id = ?")
      .run(newBalance, id);
  },

  adjustBalance(id, delta) {
    getDb()
      .prepare("UPDATE accounts SET balance = balance + ? WHERE id = ?")
      .run(delta, id);
  },

  nameExists(familyId, name) {
    const row = getDb()
      .prepare("SELECT 1 FROM accounts WHERE family_id = ? AND name = ?")
      .get(familyId, name);
    return !!row;
  },
};

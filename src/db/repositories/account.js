import { getDb, stmt } from "../index.js";

export const accountRepo = {
  create({ familyId, type, name, balance = 0, creditLimit = null }) {
    return stmt(
      "INSERT INTO accounts (family_id, type, name, balance, credit_limit) VALUES (?, ?, ?, ?, ?)",
    ).run(familyId, type, name, balance, creditLimit).lastInsertRowid;
  },

  findByFamily(familyId) {
    return stmt("SELECT * FROM accounts WHERE family_id = ? ORDER BY type, name").all(familyId);
  },

  findById(id) {
    return stmt("SELECT * FROM accounts WHERE id = ?").get(id);
  },

  updateBalance(id, newBalance) {
    stmt("UPDATE accounts SET balance = ? WHERE id = ?").run(newBalance, id);
  },

  adjustBalance(id, delta) {
    stmt("UPDATE accounts SET balance = balance + ? WHERE id = ?").run(delta, id);
  },

  update(id, { name, balance, creditLimit }) {
    const fields = [];
    const values = [];
    if (name !== undefined) { fields.push("name = ?"); values.push(name); }
    if (balance !== undefined) { fields.push("balance = ?"); values.push(balance); }
    if (creditLimit !== undefined) { fields.push("credit_limit = ?"); values.push(creditLimit); }
    if (!fields.length) return;
    values.push(id);
    getDb().prepare(`UPDATE accounts SET ${fields.join(", ")} WHERE id = ?`).run(...values);
  },

  delete(id) {
    stmt("DELETE FROM accounts WHERE id = ?").run(id);
  },

  nameExists(familyId, name) {
    return !!stmt("SELECT 1 FROM accounts WHERE family_id = ? AND name = ?").get(familyId, name);
  },
};

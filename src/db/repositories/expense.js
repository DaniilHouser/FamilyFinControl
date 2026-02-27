import { getDb, stmt } from "../index.js";

export const expenseRepo = {
  create({ familyId, kind, category, name, amount }) {
    return stmt(
      "INSERT INTO monthly_expenses (family_id, kind, category, name, amount) VALUES (?, ?, ?, ?, ?)",
    ).run(familyId, kind, category, name, amount).lastInsertRowid;
  },

  findByFamily(familyId) {
    return stmt("SELECT * FROM monthly_expenses WHERE family_id = ? ORDER BY kind, category").all(familyId);
  },

  findByKind(familyId, kind) {
    return stmt("SELECT * FROM monthly_expenses WHERE family_id = ? AND kind = ?").all(familyId, kind);
  },

  sumByKind(familyId, kind) {
    return stmt(
      "SELECT COALESCE(SUM(amount), 0) as total FROM monthly_expenses WHERE family_id = ? AND kind = ?",
    ).get(familyId, kind).total;
  },

  findById(id) {
    return stmt("SELECT * FROM monthly_expenses WHERE id = ?").get(id);
  },

  update(id, { name, amount, category }) {
    const fields = [];
    const values = [];
    if (name !== undefined) { fields.push("name = ?"); values.push(name); }
    if (amount !== undefined) { fields.push("amount = ?"); values.push(amount); }
    if (category !== undefined) { fields.push("category = ?"); values.push(category); }
    if (!fields.length) return;
    values.push(id);
    getDb().prepare(`UPDATE monthly_expenses SET ${fields.join(", ")} WHERE id = ?`).run(...values);
  },

  delete(id) {
    stmt("DELETE FROM monthly_expenses WHERE id = ?").run(id);
  },
};

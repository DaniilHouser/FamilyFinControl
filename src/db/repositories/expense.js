import { getDb } from "../index.js";

export const expenseRepo = {
  create({ familyId, kind, category, name, amount }) {
    const result = getDb()
      .prepare(
        "INSERT INTO monthly_expenses (family_id, kind, category, name, amount) VALUES (?, ?, ?, ?, ?)",
      )
      .run(familyId, kind, category, name, amount);
    return result.lastInsertRowid;
  },

  findByFamily(familyId) {
    return getDb()
      .prepare(
        "SELECT * FROM monthly_expenses WHERE family_id = ? ORDER BY kind, category",
      )
      .all(familyId);
  },

  findByKind(familyId, kind) {
    return getDb()
      .prepare(
        "SELECT * FROM monthly_expenses WHERE family_id = ? AND kind = ?",
      )
      .all(familyId, kind);
  },

  sumByKind(familyId, kind) {
    const row = getDb()
      .prepare(
        "SELECT COALESCE(SUM(amount), 0) as total FROM monthly_expenses WHERE family_id = ? AND kind = ?",
      )
      .get(familyId, kind);
    return row.total;
  },
};

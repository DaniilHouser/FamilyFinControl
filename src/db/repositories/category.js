import { stmt } from "../index.js";

export const categoryRepo = {
  findByScope(familyId, scope) {
    return stmt(
      `SELECT * FROM categories
       WHERE scope = ? AND (family_id IS NULL OR family_id = ?)
       ORDER BY sort_order, label`,
    ).all(scope, familyId);
  },

  findDefaults(scope) {
    return stmt(
      "SELECT * FROM categories WHERE scope = ? AND family_id IS NULL ORDER BY sort_order, label",
    ).all(scope);
  },

  findById(id) {
    return stmt("SELECT * FROM categories WHERE id = ?").get(id);
  },

  create({ familyId = null, scope, key, label, sortOrder = 0 }) {
    return stmt(
      "INSERT INTO categories (family_id, scope, key, label, is_default, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(familyId, scope, key, label, familyId === null ? 1 : 0, sortOrder).lastInsertRowid;
  },

  update(id, { label }) {
    if (label !== undefined) {
      stmt("UPDATE categories SET label = ? WHERE id = ?").run(label, id);
    }
  },

  delete(id) {
    stmt("DELETE FROM categories WHERE id = ?").run(id);
  },

  findAllDefaults() {
    return stmt("SELECT * FROM categories WHERE family_id IS NULL ORDER BY scope, sort_order").all();
  },
};

import { stmt } from "../index.js";

export const familyRepo = {
  create(name) {
    return stmt("INSERT INTO families (name) VALUES (?)").run(name).lastInsertRowid;
  },

  findById(id) {
    return stmt("SELECT * FROM families WHERE id = ?").get(id);
  },

  countAll() {
    return stmt("SELECT COUNT(*) as count FROM families").get().count;
  },

  deleteById(id) {
    stmt("DELETE FROM monthly_expenses WHERE family_id = ?").run(id);
    stmt("DELETE FROM transactions WHERE family_id = ?").run(id);
    stmt("DELETE FROM accounts WHERE family_id = ?").run(id);
    stmt("DELETE FROM users WHERE family_id = ?").run(id);
    stmt("DELETE FROM families WHERE id = ?").run(id);
  },
};

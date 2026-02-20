import { getDb } from "../index.js";

export const familyRepo = {
  create(name) {
    const result = getDb()
      .prepare("INSERT INTO families (name) VALUES (?)")
      .run(name);
    return result.lastInsertRowid;
  },

  findById(id) {
    return getDb().prepare("SELECT * FROM families WHERE id = ?").get(id);
  },
};

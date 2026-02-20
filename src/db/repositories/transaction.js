import { getDb } from "../index.js";

export const transactionRepo = {
  create({
    familyId,
    userId,
    accountId,
    type,
    amount,
    category = "",
    description = "",
  }) {
    const result = getDb()
      .prepare(
        `INSERT INTO transactions (family_id, user_id, account_id, type, amount, category, description)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(familyId, userId, accountId, type, amount, category, description);
    return result.lastInsertRowid;
  },

  findByFamily(familyId, limit = 10, offset = 0) {
    return getDb()
      .prepare(
        `SELECT t.*, a.name as account_name, a.type as account_type
         FROM transactions t
         JOIN accounts a ON a.id = t.account_id
         WHERE t.family_id = ?
         ORDER BY t.created_at DESC
         LIMIT ? OFFSET ?`,
      )
      .all(familyId, limit, offset);
  },

  countByFamily(familyId) {
    const row = getDb()
      .prepare("SELECT COUNT(*) as count FROM transactions WHERE family_id = ?")
      .get(familyId);
    return row.count;
  },

  monthlyExpenses(familyId, year, month) {
    const from = `${year}-${String(month).padStart(2, "0")}-01`;
    const toMonth = month === 12 ? 1 : month + 1;
    const toYear = month === 12 ? year + 1 : year;
    const to = `${toYear}-${String(toMonth).padStart(2, "0")}-01`;

    const row = getDb()
      .prepare(
        `SELECT COALESCE(SUM(amount), 0) as total
         FROM transactions
         WHERE family_id = ? AND type = 'expense'
           AND created_at >= ? AND created_at < ?`,
      )
      .get(familyId, from, to);
    return row.total;
  },
};

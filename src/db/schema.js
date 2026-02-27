import { getDb } from "./index.js";

export function initSchema() {
  const db = getDb();

  db.exec(`
    CREATE TABLE IF NOT EXISTS families (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      telegram_id INTEGER NOT NULL UNIQUE,
      family_id INTEGER NOT NULL,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'owner',
      blocked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (family_id) REFERENCES families(id)
    );

    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      family_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      name TEXT NOT NULL,
      balance REAL NOT NULL DEFAULT 0,
      credit_limit REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (family_id) REFERENCES families(id),
      UNIQUE(family_id, name)
    );

    CREATE TABLE IF NOT EXISTS monthly_expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      family_id INTEGER NOT NULL,
      kind TEXT NOT NULL,
      category TEXT NOT NULL,
      name TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (family_id) REFERENCES families(id)
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      family_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      account_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      category TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (family_id) REFERENCES families(id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (account_id) REFERENCES accounts(id)
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      family_id INTEGER,
      scope TEXT NOT NULL,
      key TEXT NOT NULL,
      label TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (family_id) REFERENCES families(id)
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_unique
      ON categories(family_id, scope, key);

    CREATE INDEX IF NOT EXISTS idx_transactions_family
      ON transactions(family_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_accounts_family
      ON accounts(family_id);
    CREATE INDEX IF NOT EXISTS idx_users_telegram
      ON users(telegram_id);
  `);

  migrateBlockedColumn(db);
  seedDefaultCategories(db);
}

function migrateBlockedColumn(db) {
  const columns = db.pragma("table_info(users)");
  const hasBlocked = columns.some((c) => c.name === "blocked");
  if (!hasBlocked) {
    db.exec("ALTER TABLE users ADD COLUMN blocked INTEGER NOT NULL DEFAULT 0");
  }
}

function seedDefaultCategories(db) {
  const existing = db
    .prepare("SELECT COUNT(*) as c FROM categories WHERE family_id IS NULL")
    .get();
  if (existing.c > 0) return;

  const insert = db.prepare(
    "INSERT OR IGNORE INTO categories (family_id, scope, key, label, is_default, sort_order) VALUES (NULL, ?, ?, ?, 1, ?)",
  );

  const seeds = [
    { scope: "income_source", items: [
      { key: "salary", label: "Зарплата" },
      { key: "transfer", label: "Перевод" },
      { key: "freelance", label: "Фриланс" },
      { key: "refund", label: "Возврат" },
      { key: "other", label: "Прочее" },
    ]},
    { scope: "expense", items: [
      { key: "food", label: "Продукты" },
      { key: "restaurant", label: "Ресторан" },
      { key: "transport", label: "Транспорт" },
      { key: "entertainment", label: "Развлечения" },
      { key: "health", label: "Здоровье" },
      { key: "clothing", label: "Одежда" },
      { key: "home", label: "Дом" },
      { key: "other", label: "Прочее" },
    ]},
    { scope: "fixed_expense", items: [
      { key: "rent", label: "Аренда" },
      { key: "credit", label: "Кредит" },
      { key: "insurance", label: "Страховки" },
      { key: "phone", label: "Телефон" },
      { key: "internet", label: "Интернет" },
      { key: "other_fixed", label: "Прочее (фикс.)" },
    ]},
    { scope: "variable_expense", items: [
      { key: "utilities", label: "Коммуналка" },
      { key: "credit_cards", label: "Кредитные карты" },
      { key: "other_variable", label: "Прочее (перем.)" },
    ]},
  ];

  const insertAll = db.transaction(() => {
    for (const { scope, items } of seeds) {
      items.forEach((item, idx) => insert.run(scope, item.key, item.label, idx));
    }
  });
  insertAll();
}

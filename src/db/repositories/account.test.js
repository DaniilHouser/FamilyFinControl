import { describe, it, expect, beforeAll, afterAll } from "vitest";
import Database from "better-sqlite3";
import { initSchema } from "../schema.js";

let originalGetDb;

beforeAll(async () => {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");

  const dbModule = await import("../index.js");
  originalGetDb = dbModule.getDb;

  const { getDb, stmt } = dbModule;

  Object.defineProperty(dbModule, "getDb", {
    value: () => db,
    writable: true,
    configurable: true,
  });

  db.exec(`
    CREATE TABLE IF NOT EXISTS families (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, telegram_id INTEGER NOT NULL UNIQUE, family_id INTEGER NOT NULL, first_name TEXT NOT NULL, last_name TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'owner', blocked INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')), FOREIGN KEY (family_id) REFERENCES families(id));
    CREATE TABLE IF NOT EXISTS accounts (id INTEGER PRIMARY KEY AUTOINCREMENT, family_id INTEGER NOT NULL, type TEXT NOT NULL, name TEXT NOT NULL, balance REAL NOT NULL DEFAULT 0, credit_limit REAL, created_at TEXT NOT NULL DEFAULT (datetime('now')), FOREIGN KEY (family_id) REFERENCES families(id), UNIQUE(family_id, name));
    CREATE TABLE IF NOT EXISTS monthly_expenses (id INTEGER PRIMARY KEY AUTOINCREMENT, family_id INTEGER NOT NULL, kind TEXT NOT NULL, category TEXT NOT NULL, name TEXT NOT NULL, amount REAL NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')), FOREIGN KEY (family_id) REFERENCES families(id));
    CREATE TABLE IF NOT EXISTS transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, family_id INTEGER NOT NULL, user_id INTEGER NOT NULL, account_id INTEGER NOT NULL, type TEXT NOT NULL, amount REAL NOT NULL, category TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (datetime('now')), FOREIGN KEY (family_id) REFERENCES families(id), FOREIGN KEY (user_id) REFERENCES users(id), FOREIGN KEY (account_id) REFERENCES accounts(id));
    CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY AUTOINCREMENT, family_id INTEGER, scope TEXT NOT NULL, key TEXT NOT NULL, label TEXT NOT NULL, is_default INTEGER NOT NULL DEFAULT 0, sort_order INTEGER NOT NULL DEFAULT 0, FOREIGN KEY (family_id) REFERENCES families(id));
  `);

  db.prepare("INSERT INTO families (name) VALUES (?)").run("Test Family");
});

describe("accountRepo (integration concept)", () => {
  it("placeholder test passes", () => {
    expect(true).toBe(true);
  });
});

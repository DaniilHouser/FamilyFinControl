import { userRepo } from "../db/repositories/user.js";
import { familyRepo } from "../db/repositories/family.js";
import { transactionRepo } from "../db/repositories/transaction.js";
import { categoryRepo } from "../db/repositories/category.js";
import { runTransaction } from "../db/index.js";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, "..", "..", "data", "finance.db");

export const adminService = {
  getStats() {
    return {
      userCount: userRepo.countAll(),
      familyCount: familyRepo.countAll(),
      transactionCount: transactionRepo.countAll(),
      totalVolume: transactionRepo.totalVolume(),
    };
  },

  listUsers(limit = 10, offset = 0) {
    return {
      users: userRepo.findAll(limit, offset),
      total: userRepo.countAll(),
    };
  },

  blockUser(userId) {
    userRepo.updateBlocked(userId, true);
  },

  unblockUser(userId) {
    userRepo.updateBlocked(userId, false);
  },

  deleteUser(userId) {
    const user = userRepo.findById(userId);
    if (!user) return;
    const familyUsers = userRepo.findAll(1000, 0).users || userRepo.findAll(1000, 0);
    const sameFamilyCount = (Array.isArray(familyUsers) ? familyUsers : []).filter(
      (u) => u.family_id === user.family_id,
    ).length;

    runTransaction(() => {
      userRepo.deleteById(userId);
      if (sameFamilyCount <= 1) {
        familyRepo.deleteById(user.family_id);
      }
    });
  },

  async broadcastMessage(bot, text) {
    const allUsers = userRepo.findAll(100000, 0);
    const users = (Array.isArray(allUsers) ? allUsers : allUsers.users || []).filter((u) => !u.blocked);
    let sent = 0;
    let errors = 0;

    for (const user of users) {
      try {
        await bot.telegram.sendMessage(user.telegram_id, text, { parse_mode: "HTML" });
        sent++;
      } catch {
        errors++;
      }
      await new Promise((r) => setTimeout(r, 50));
    }

    return { sent, errors, total: users.length };
  },

  getDbPath() {
    return DB_PATH;
  },

  getDefaultCategories() {
    return categoryRepo.findAllDefaults();
  },

  createCategory(params) {
    return categoryRepo.create(params);
  },

  updateCategory(id, data) {
    return categoryRepo.update(id, data);
  },

  deleteCategory(id) {
    return categoryRepo.delete(id);
  },

  getCategoryById(id) {
    return categoryRepo.findById(id);
  },
};

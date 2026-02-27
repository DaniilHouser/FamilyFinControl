import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../config.js", () => ({
  config: {
    currency: "$",
    adminIds: [111, 222],
  },
}));

const { parseAmount, money, isAdmin, accountTypeLabel, formatTransaction } = await import("./helpers.js");

describe("parseAmount", () => {
  it("returns null for empty input", () => {
    expect(parseAmount(null)).toBeNull();
    expect(parseAmount(undefined)).toBeNull();
    expect(parseAmount("")).toBeNull();
  });

  it("parses integer", () => {
    expect(parseAmount("100")).toBe(100);
  });

  it("parses decimal with dot", () => {
    expect(parseAmount("99.99")).toBe(99.99);
  });

  it("parses decimal with comma", () => {
    expect(parseAmount("99,99")).toBe(99.99);
  });

  it("strips spaces", () => {
    expect(parseAmount("1 000")).toBe(1000);
  });

  it("returns null for negative", () => {
    expect(parseAmount("-5")).toBeNull();
  });

  it("returns null for non-numeric", () => {
    expect(parseAmount("abc")).toBeNull();
  });

  it("rounds to 2 decimals", () => {
    expect(parseAmount("1.999")).toBe(2);
    expect(parseAmount("1.001")).toBe(1);
  });
});

describe("money", () => {
  it("formats with currency symbol", () => {
    expect(money(100)).toBe("$100.00");
    expect(money(0)).toBe("$0.00");
    expect(money(99.9)).toBe("$99.90");
  });
});

describe("isAdmin", () => {
  it("returns true for admin IDs", () => {
    expect(isAdmin(111)).toBe(true);
    expect(isAdmin(222)).toBe(true);
  });

  it("returns false for non-admin IDs", () => {
    expect(isAdmin(333)).toBe(false);
    expect(isAdmin(0)).toBe(false);
  });
});

describe("accountTypeLabel", () => {
  it("returns label for known types", () => {
    expect(accountTypeLabel("cash")).toBe("💵 Наличные");
    expect(accountTypeLabel("credit_card")).toBe("🏦 Кредитная карта");
  });

  it("returns type as-is for unknown", () => {
    expect(accountTypeLabel("crypto")).toBe("crypto");
  });
});

describe("formatTransaction", () => {
  it("formats income", () => {
    const result = formatTransaction({
      type: "income",
      amount: 500,
      account_name: "BofA",
      category: "Зарплата",
      description: "",
      created_at: "2026-01-15T10:30:00",
    });
    expect(result).toContain("💰");
    expect(result).toContain("+$500.00");
    expect(result).toContain("BofA");
    expect(result).toContain("[Зарплата]");
  });

  it("formats expense", () => {
    const result = formatTransaction({
      type: "expense",
      amount: 50,
      account_name: "Chase",
      category: "Продукты",
      description: "Магазин",
      created_at: "2026-01-15T10:30:00",
    });
    expect(result).toContain("💸");
    expect(result).toContain("-$50.00");
    expect(result).toContain("Магазин");
  });
});

import { describe, expect, it } from "vitest";
import { allocate, formatMoney, percentOf } from "../src/money.ts";

describe("percentOf", () => {
  it("rounds half up to whole minor units", () => {
    expect(percentOf(1690, 10)).toBe(169);
    expect(percentOf(995, 15)).toBe(149); // 149.25
    expect(percentOf(990, 15)).toBe(149); // 148.5 → 149
    expect(percentOf(1000, 100)).toBe(1000);
  });
});

describe("allocate", () => {
  it("splits proportionally and always sums to the total", () => {
    expect(allocate(100, [1000, 1000, 1000])).toEqual([33, 33, 34]);
    expect(allocate(169, [790, 1690])).toEqual([53, 116]);
  });

  it("handles a single line, zero total and empty input", () => {
    expect(allocate(250, [999])).toEqual([250]);
    expect(allocate(0, [790, 1690])).toEqual([0, 0]);
    expect(allocate(10, [])).toEqual([]);
  });

  it("never loses or invents a cent across many random splits", () => {
    for (let run = 0; run < 500; run++) {
      const weights = Array.from({ length: 1 + (run % 7) }, (_, i) => ((run * 37 + i * 101) % 5000) + 1);
      const total = (run * 53) % 10_000;
      const shares = allocate(total, weights);
      expect(shares.reduce((a, b) => a + b, 0)).toBe(total);
      expect(shares.every((share) => share >= 0)).toBe(true);
    }
  });
});

describe("formatMoney", () => {
  it("formats minor units", () => {
    expect(formatMoney(1290, "EUR", "en")).toBe("€12.90");
  });
});

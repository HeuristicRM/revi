import { describe, expect, it } from "bun:test";
import { highestSeverity, meetsThreshold } from "../src/severity.js";

describe("severity helpers", () => {
  it("compares thresholds", () => {
    expect(meetsThreshold("high", "medium")).toBe(true);
    expect(meetsThreshold("low", "high")).toBe(false);
  });

  it("finds highest severity", () => {
    expect(highestSeverity(["low", "critical", "medium"])).toBe("critical");
  });
});

import { describe, expect, it } from "bun:test";
import { hasRequiredStaticFailure } from "../src/static-analysis.js";
import type { StaticAnalysisResult } from "../src/types.js";

describe("static analysis gating", () => {
  it("blocks on required failures", () => {
    expect(hasRequiredStaticFailure([result({ required: true, status: "failed" })])).toBe(true);
  });

  it("does not block on optional failures", () => {
    expect(hasRequiredStaticFailure([result({ required: false, status: "failed" })])).toBe(false);
  });
});

function result(
  overrides: Pick<StaticAnalysisResult, "required" | "status">,
): StaticAnalysisResult {
  return {
    name: "lint",
    command: "bun run lint",
    timeoutMs: 120_000,
    exitCode: overrides.status === "passed" ? 0 : 1,
    stdout: "",
    stderr: "",
    durationMs: 1,
    ...overrides,
  };
}

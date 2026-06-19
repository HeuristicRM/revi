import { describe, expect, it } from "bun:test";
import { applyReviewSignalPolicy } from "../src/review-policy.js";
import type { Finding, ReviewResult } from "../src/types.js";

describe("applyReviewSignalPolicy", () => {
  it("suppresses low-confidence findings", () => {
    const result = applyReviewSignalPolicy(review([finding("high", 0.4)]), {
      minConfidence: 0.7,
      maxFindings: 5,
    });

    expect(result.findings).toHaveLength(0);
    expect(result.shouldBlock).toBe(false);
    expect(result.testGaps[0]).toContain("Suppressed low-confidence finding");
  });

  it("keeps the highest-severity, highest-confidence findings under the cap", () => {
    const result = applyReviewSignalPolicy(
      review([finding("medium", 0.95, "medium"), finding("critical", 0.75, "critical")]),
      {
        minConfidence: 0.7,
        maxFindings: 1,
      },
    );

    expect(result.findings.map((item) => item.title)).toEqual(["critical"]);
    expect(result.risk).toBe("critical");
    expect(result.testGaps[0]).toContain("max 1 finding cap");
  });
});

function review(findings: Finding[]): ReviewResult {
  return {
    summary: "Review summary",
    risk: "high",
    shouldBlock: true,
    findings,
    testGaps: [],
  };
}

function finding(severity: Finding["severity"], confidence: number, title = "finding"): Finding {
  return {
    severity,
    confidence,
    title,
    evidence: "evidence",
    recommendation: "fix it",
  };
}

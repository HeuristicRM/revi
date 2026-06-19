import { highestSeverity } from "./severity.js";
import type { Finding, ReviewResult, Severity } from "./types.js";

export type ReviewSignalPolicy = {
  minConfidence: number;
  maxFindings: number;
};

const severityOrder: Record<Severity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

export function applyReviewSignalPolicy(
  result: ReviewResult,
  policy: ReviewSignalPolicy,
): ReviewResult {
  const supported = result.findings
    .filter((finding) => finding.confidence >= policy.minConfidence)
    .sort(compareFindings);
  const selected = supported.slice(0, policy.maxFindings);
  const suppressed = result.findings.filter((finding) => !selected.includes(finding));

  return {
    ...result,
    findings: selected,
    testGaps: [...result.testGaps, ...suppressionNotes(suppressed, policy)],
    risk:
      selected.length > 0 ? highestSeverity(selected.map((finding) => finding.severity)) : "low",
    shouldBlock: result.shouldBlock && selected.length > 0,
  };
}

function compareFindings(left: Finding, right: Finding): number {
  return (
    severityOrder[right.severity] - severityOrder[left.severity] ||
    right.confidence - left.confidence
  );
}

function suppressionNotes(findings: Finding[], policy: ReviewSignalPolicy): string[] {
  return findings.map((finding) =>
    finding.confidence < policy.minConfidence
      ? `Suppressed low-confidence finding (${Math.round(
          finding.confidence * 100,
        )}% < ${Math.round(policy.minConfidence * 100)}%): ${finding.title}`
      : `Suppressed finding after max ${policy.maxFindings} finding cap: ${finding.title}`,
  );
}

import type { Severity } from "./types.js";

const severityOrder: Record<Severity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

export function meetsThreshold(value: Severity, threshold: Severity): boolean {
  return severityOrder[value] >= severityOrder[threshold];
}

export function highestSeverity(values: Severity[]): Severity {
  return values.reduce<Severity>(
    (highest, value) => (severityOrder[value] > severityOrder[highest] ? value : highest),
    "low",
  );
}

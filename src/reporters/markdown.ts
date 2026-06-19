import type {
  Finding,
  QaResult,
  ReviewContextPack,
  ReviewResult,
  StaticAnalysisResult,
} from "../types.js";

export function renderReviewMarkdown(result: ReviewResult): string {
  return [
    "<!-- revi:review -->",
    "# Revi PR Review",
    "",
    `**Risk:** ${result.risk}`,
    `**Block merge:** ${result.shouldBlock ? "yes" : "no"}`,
    "",
    result.summary,
    "",
    renderContextPack(result.contextPack),
    "",
    renderStaticAnalysis(result.staticAnalysis ?? []),
    "",
    renderFindings("Findings", result.findings),
    renderList("Test Gaps", result.testGaps),
  ].join("\n");
}

function renderContextPack(contextPack: ReviewContextPack | undefined): string {
  if (!contextPack) {
    return "## Context Used\n\nNone.";
  }

  return [
    "## Context Used",
    "",
    `Changed files: ${contextPack.changedFiles.length}`,
    `Guidance docs: ${contextPack.documents.map((document) => `\`${document.path}\``).join(", ") || "none"}`,
    contextPack.pullRequest?.title ? `PR title: ${contextPack.pullRequest.title}` : undefined,
  ]
    .filter(Boolean)
    .join("\n");
}

function renderStaticAnalysis(results: StaticAnalysisResult[]): string {
  if (results.length === 0) {
    return "## Deterministic Checks\n\nNone configured or detected.";
  }

  return [
    "## Deterministic Checks",
    "",
    "| Check | Status | Required | Duration |",
    "| --- | --- | --- | ---: |",
    ...results.map(
      (result) =>
        `| \`${result.name}\` | ${result.status} | ${result.required ? "yes" : "no"} | ${result.durationMs}ms |`,
    ),
    "",
    ...results
      .filter(hasOutput)
      .flatMap((result) => [
        `<details><summary>${result.name} output</summary>`,
        "",
        "```text",
        [result.stdout, result.stderr].filter(Boolean).join("\n\n") || "(empty)",
        "```",
        "",
        "</details>",
        "",
      ]),
  ].join("\n");
}

export function renderQaMarkdown(result: QaResult): string {
  return [
    "<!-- revi:qa -->",
    "# Revi QA",
    "",
    `**Status:** ${result.status}`,
    `**Risk:** ${result.risk}`,
    `**Block merge:** ${result.shouldBlock ? "yes" : "no"}`,
    "",
    result.summary,
    "",
    renderFindings("Failures", result.failures),
    renderList("Next Steps", result.nextSteps),
  ].join("\n");
}

function renderFindings(title: string, findings: Finding[]): string {
  if (findings.length === 0) {
    return `## ${title}\n\nNone.`;
  }

  return [
    `## ${title}`,
    "",
    ...findings.map((finding, index) => {
      const location = finding.file
        ? ` (${finding.file}${finding.line ? `:${finding.line}` : ""})`
        : "";
      return [
        `### ${index + 1}. [${finding.severity}] ${finding.title}${location}`,
        "",
        `**Evidence:** ${finding.evidence}`,
        "",
        `**Recommendation:** ${finding.recommendation}`,
      ].join("\n");
    }),
  ].join("\n");
}

function renderList(title: string, items: string[]): string {
  if (items.length === 0) {
    return `## ${title}\n\nNone.`;
  }

  return [`## ${title}`, "", ...items.map((item) => `- ${item}`)].join("\n");
}

function hasOutput(result: StaticAnalysisResult): boolean {
  return Boolean(result.stdout || result.stderr);
}

import { describe, expect, it } from "bun:test";
import { renderQaMarkdown, renderReviewMarkdown } from "../src/reporters/markdown.js";

describe("markdown reporters", () => {
  it("renders review result", () => {
    const markdown = renderReviewMarkdown({
      summary: "Looks okay.",
      risk: "low",
      shouldBlock: false,
      findings: [],
      testGaps: [],
    });

    expect(markdown).toContain("<!-- revi:review -->");
    expect(markdown).toContain("Looks okay.");
  });

  it("renders QA result", () => {
    const markdown = renderQaMarkdown({
      summary: "QA passed.",
      status: "passed",
      risk: "low",
      shouldBlock: false,
      failures: [],
      nextSteps: [],
    });

    expect(markdown).toContain("<!-- revi:qa -->");
    expect(markdown).toContain("QA passed.");
  });
});

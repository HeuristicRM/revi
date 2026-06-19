import type {
  ModelProvider,
  ModelRequest,
  ModelResponse,
  QaResult,
  ReviewResult,
} from "../types.js";

export class MockProvider implements ModelProvider {
  readonly name = "mock" as const;

  async completeJson<T>(request: ModelRequest): Promise<ModelResponse<T>> {
    const data = request.kind === "qa" ? mockQaResult() : mockReviewResult();
    return {
      data: data as T,
      model: "mock",
      usage: {
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
      },
    };
  }
}

function mockReviewResult(): ReviewResult {
  return {
    summary: "Mock review completed. No blocking issues were found.",
    risk: "low",
    shouldBlock: false,
    findings: [],
    testGaps: ["Mock mode does not inspect model reasoning."],
  };
}

function mockQaResult(): QaResult {
  return {
    summary: "Mock QA analysis completed.",
    status: "passed",
    risk: "low",
    shouldBlock: false,
    failures: [],
    nextSteps: ["Run without --dry-run or --provider mock for model-backed analysis."],
  };
}

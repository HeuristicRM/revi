import type { DiffContext } from "../git.js";
import type {
  ModelProvider,
  ReviewContextPack,
  ReviewResult,
  StaticAnalysisResult,
} from "../types.js";
import { reviewSchema } from "./schemas.js";

export type RunReviewOptions = {
  provider: ModelProvider;
  model: string;
  diff: DiffContext;
  staticAnalysis: StaticAnalysisResult[];
  contextPack: ReviewContextPack;
};

export async function runReview(options: RunReviewOptions): Promise<ReviewResult> {
  const response = await options.provider.completeJson<ReviewResult>({
    kind: "review",
    model: options.model,
    schemaName: "revi_review",
    schema: reviewSchema,
    temperature: 0.1,
    messages: [
      {
        role: "system",
        content: reviewSystemPrompt,
      },
      {
        role: "user",
        content: [
          `Base: ${options.diff.base}`,
          `Head: ${options.diff.head}`,
          "",
          "Deterministic static analysis results:",
          "```json",
          JSON.stringify(staticAnalysisForPrompt(options.staticAnalysis), null, 2),
          "```",
          "",
          "Repository and PR context:",
          "```json",
          JSON.stringify(contextPackForPrompt(options.contextPack), null, 2),
          "```",
          "",
          "Review this pull request diff. Report only issues that are supported by the diff.",
          "",
          "```diff",
          options.diff.diff,
          "```",
        ].join("\n"),
      },
    ],
  });

  return response.data;
}

const reviewSystemPrompt = [
  "You are Revi, a senior code review agent for CI.",
  "Prioritize correctness bugs, security issues, data loss, race conditions, migration risk, and missing tests for changed behavior.",
  "Treat deterministic static-analysis failures as stronger evidence than your own inference.",
  "Do not nitpick style unless it creates a real maintenance or user-facing risk.",
  "Every finding must cite concrete evidence from the provided diff, static-analysis output, or context pack.",
  "If evidence is insufficient, put the concern in testGaps instead of findings.",
  "Set shouldBlock only when the change should not merge without a fix.",
].join(" ");

function staticAnalysisForPrompt(results: StaticAnalysisResult[]): unknown {
  return results.map((result) => ({
    name: result.name,
    command: result.command,
    required: result.required,
    status: result.status,
    exitCode: result.exitCode,
    durationMs: result.durationMs,
    stdout: result.stdout,
    stderr: result.stderr,
  }));
}

function contextPackForPrompt(pack: ReviewContextPack): unknown {
  return {
    changedFiles: pack.changedFiles,
    pullRequest: pack.pullRequest,
    documents: pack.documents.map((document) => ({
      path: document.path,
      content: document.content,
    })),
  };
}

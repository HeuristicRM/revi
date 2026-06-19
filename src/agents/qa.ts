import type { CommandResult } from "../shell.js";
import type { ModelProvider, QaResult } from "../types.js";
import { qaSchema } from "./schemas.js";

export type RunQaOptions = {
  provider: ModelProvider;
  model: string;
  commandResult: CommandResult;
  url?: string | undefined;
};

export async function runQa(options: RunQaOptions): Promise<QaResult> {
  const response = await options.provider.completeJson<QaResult>({
    kind: "qa",
    model: options.model,
    schemaName: "revi_qa",
    schema: qaSchema,
    temperature: 0.1,
    messages: [
      {
        role: "system",
        content: qaSystemPrompt,
      },
      {
        role: "user",
        content: [
          options.url ? `Preview URL: ${options.url}` : "Preview URL: not provided",
          `Command: ${options.commandResult.command}`,
          `Exit code: ${options.commandResult.exitCode}`,
          `Duration ms: ${options.commandResult.durationMs}`,
          `Timed out: ${options.commandResult.timedOut}`,
          "",
          "STDOUT:",
          "```text",
          options.commandResult.stdout || "(empty)",
          "```",
          "",
          "STDERR:",
          "```text",
          options.commandResult.stderr || "(empty)",
          "```",
        ].join("\n"),
      },
    ],
  });

  return response.data;
}

const qaSystemPrompt = [
  "You are Revi QA, a CI QA agent.",
  "Analyze the test or browser automation result exactly as provided.",
  "Identify real failures, likely user impact, and the smallest useful next verification step.",
  "Do not claim to have browsed a page unless the command output proves it.",
  "If the command failed or timed out, status must be failed or error.",
  "Set shouldBlock when the failure indicates a regression or when QA did not complete.",
].join(" ");

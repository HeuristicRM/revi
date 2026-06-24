import { Command } from "commander";
import { runQa } from "../agents/qa.js";
import { loadConfig } from "../config.js";
import { publishGithubOutput } from "../github.js";
import { createProvider } from "../providers/index.js";
import { renderQaMarkdown } from "../reporters/markdown.js";
import { meetsThreshold } from "../severity.js";
import { runCommand } from "../shell.js";
import type { ProviderName, Severity } from "../types.js";

type QaCommandOptions = {
  command?: string;
  config?: string;
  dryRun?: boolean;
  failOn?: Severity;
  model?: string;
  output?: "markdown" | "json";
  provider?: ProviderName;
  timeoutMs?: string;
  url?: string;
  noComment?: boolean;
};

export function qaCommand(): Command {
  return new Command("qa")
    .description("Run a QA command and analyze the result")
    .option("--command <cmd>", "QA command to run, for example: npx playwright test")
    .option("--config <path>", "path to revi config")
    .option("--dry-run", "use mock provider and avoid model calls")
    .option("--fail-on <severity>", "fail threshold: low, medium, high, critical")
    .option("--model <model>", "OpenRouter model slug or alias")
    .option("--output <format>", "markdown or json", "markdown")
    .option("--provider <name>", "openrouter or mock")
    .option("--timeout-ms <ms>", "QA command timeout in milliseconds")
    .option("--url <url>", "preview URL under test")
    .option("--no-comment", "skip GitHub PR comment")
    .action(async (options: QaCommandOptions) => {
      const config = loadConfig(options.config);
      const providerName = options.provider ?? config.provider;
      const provider = createProvider(providerName, Boolean(options.dryRun), {
        openrouter: config.openrouter,
      });
      const command = options.command ?? config.qa.command;
      const timeoutMs = Number(options.timeoutMs ?? config.qa.timeoutMs);
      const failOn = options.failOn ?? config.failOn;

      if (!command) {
        throw new Error("QA command is required. Pass --command or configure qa.command.");
      }

      const commandResult = options.dryRun
        ? {
            command,
            exitCode: 0,
            stdout: "Dry run: QA command was not executed.",
            stderr: "",
            durationMs: 0,
            timedOut: false,
          }
        : await runCommand(command, timeoutMs);

      const result = await runQa({
        provider,
        model: options.model ?? config.model,
        commandResult,
        url: options.url ?? config.qa.url,
      });

      const body =
        options.output === "json" ? JSON.stringify(result, null, 2) : renderQaMarkdown(result);
      console.log(body);

      await publishGithubOutput({
        body,
        marker: "<!-- revi:qa -->",
        comment: config.github.comment && options.noComment !== true,
        summary: config.github.summary,
      });

      const commandFailed = commandResult.exitCode !== 0 || commandResult.timedOut;
      if ((result.shouldBlock && meetsThreshold(result.risk, failOn)) || commandFailed) {
        process.exitCode = 1;
      }
    });
}

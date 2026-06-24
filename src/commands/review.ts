import { Command } from "commander";
import { runReview } from "../agents/review.js";
import { loadConfig } from "../config.js";
import { collectContextPack } from "../context-pack.js";
import { collectDiff, type DiffContext } from "../git.js";
import { publishGithubOutput } from "../github.js";
import { createProvider } from "../providers/index.js";
import { renderReviewMarkdown } from "../reporters/markdown.js";
import { highestSeverity, meetsThreshold } from "../severity.js";
import {
  hasRequiredStaticFailure,
  planStaticAnalysis,
  runStaticAnalysis,
} from "../static-analysis.js";
import type { ProviderName, Severity } from "../types.js";

type ReviewCommandOptions = {
  base?: string;
  config?: string;
  dryRun?: boolean;
  failOn?: Severity;
  model?: string;
  output?: "markdown" | "json";
  provider?: ProviderName;
  noComment?: boolean;
  skipStaticAnalysis?: boolean;
};

export function reviewCommand(): Command {
  return new Command("review")
    .description("Review the current pull request diff")
    .option("--base <ref>", "base ref to diff against")
    .option("--config <path>", "path to revi config")
    .option("--dry-run", "use mock provider and avoid model calls")
    .option("--fail-on <severity>", "fail threshold: low, medium, high, critical")
    .option("--model <model>", "OpenRouter model slug or alias")
    .option("--output <format>", "markdown or json", "markdown")
    .option("--provider <name>", "openrouter or mock")
    .option("--skip-static-analysis", "skip deterministic static-analysis commands")
    .option("--no-comment", "skip GitHub PR comment")
    .action(async (options: ReviewCommandOptions) => {
      const config = loadConfig(options.config);
      const providerName = options.provider ?? config.provider;
      const provider = createProvider(providerName, Boolean(options.dryRun));
      const failOn = options.failOn ?? config.failOn;
      const diff = options.dryRun
        ? dryRunDiff()
        : collectDiff({
            base: options.base ?? config.review.base,
            include: config.review.include,
            exclude: config.review.exclude,
            maxBytes: config.maxDiffBytes,
          });
      const staticAnalysisCommands = options.skipStaticAnalysis
        ? []
        : planStaticAnalysis(config.review.staticAnalysis);
      const staticAnalysis = await runStaticAnalysis(staticAnalysisCommands);
      const contextPack = collectContextPack({
        enabled: config.review.context.enabled,
        base: options.base ?? config.review.base,
        documents: config.review.context.documents,
        maxBytes: config.review.context.maxBytes,
      });
      const result = await runReview({
        provider,
        model: options.model ?? config.model,
        diff,
        staticAnalysis,
        contextPack,
      });
      const deterministicBlock = hasRequiredStaticFailure(staticAnalysis);
      result.staticAnalysis = staticAnalysis;
      result.contextPack = contextPack;
      if (deterministicBlock) {
        result.shouldBlock = true;
        result.risk = highestSeverity([result.risk, "high"]);
      }

      const body =
        options.output === "json" ? JSON.stringify(result, null, 2) : renderReviewMarkdown(result);
      console.log(body);

      await publishGithubOutput({
        body,
        marker: "<!-- revi:review -->",
        comment: config.github.comment && options.noComment !== true,
        summary: config.github.summary,
      });

      if (deterministicBlock || (result.shouldBlock && meetsThreshold(result.risk, failOn))) {
        process.exitCode = 1;
      }
    });
}

function dryRunDiff(): DiffContext {
  return {
    base: "dry-run",
    head: "dry-run",
    diff: "Dry run: git diff collection was skipped.",
  };
}

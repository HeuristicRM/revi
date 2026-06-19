import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import type { AppConfig } from "./types.js";

const severitySchema = z.enum(["low", "medium", "high", "critical"]);

const staticAnalysisCommandSchema = z.object({
  name: z.string().min(1),
  command: z.string().min(1),
  timeoutMs: z.number().int().positive().default(120_000),
  required: z.boolean().default(true),
});

const configSchema = z.object({
  provider: z.enum(["openrouter", "mock"]).default("openrouter"),
  model: z.string().min(1).default("~openai/gpt-latest"),
  failOn: severitySchema.default("high"),
  maxDiffBytes: z.number().int().positive().default(180_000),
  review: z
    .object({
      base: z.string().min(1).optional(),
      include: z.array(z.string()).default(["**/*"]),
      exclude: z.array(z.string()).default(["package-lock.json", "dist/**", "coverage/**"]),
      context: z
        .object({
          enabled: z.boolean().default(true),
          maxBytes: z.number().int().positive().default(60_000),
          documents: z
            .array(z.string())
            .default(["README.md", "AGENTS.md", "CONTRIBUTING.md", "CODEOWNERS"]),
        })
        .default({
          enabled: true,
          maxBytes: 60_000,
          documents: ["README.md", "AGENTS.md", "CONTRIBUTING.md", "CODEOWNERS"],
        }),
      staticAnalysis: z
        .object({
          enabled: z.boolean().default(true),
          autoDetect: z.boolean().default(true),
          commands: z.array(staticAnalysisCommandSchema).default([]),
        })
        .default({ enabled: true, autoDetect: true, commands: [] }),
    })
    .default({
      include: ["**/*"],
      exclude: ["package-lock.json", "dist/**", "coverage/**"],
      context: {
        enabled: true,
        maxBytes: 60_000,
        documents: ["README.md", "AGENTS.md", "CONTRIBUTING.md", "CODEOWNERS"],
      },
      staticAnalysis: { enabled: true, autoDetect: true, commands: [] },
    }),
  qa: z
    .object({
      command: z.string().min(1).optional(),
      url: z.string().min(1).optional(),
      timeoutMs: z.number().int().positive().default(600_000),
    })
    .default({ timeoutMs: 600_000 }),
  github: z
    .object({
      comment: z.boolean().default(true),
      summary: z.boolean().default(true),
    })
    .default({ comment: true, summary: true }),
});

export type ConfigInput = z.input<typeof configSchema>;

export function defaultConfig(): AppConfig {
  return applyEnv(configSchema.parse({}));
}

export function loadConfig(configPath?: string): AppConfig {
  const path = configPath ? resolve(configPath) : resolve("revi.config.json");
  if (!existsSync(path)) {
    return defaultConfig();
  }

  const raw = readFileSync(path, "utf8");
  const parsed = configSchema.parse(JSON.parse(raw));
  return applyEnv(parsed);
}

function applyEnv(config: AppConfig): AppConfig {
  return {
    ...config,
    model: process.env.REVI_MODEL || config.model,
    review: {
      ...config.review,
      base: expandEnv(config.review.base),
      include: config.review.include.map(expandEnv),
      exclude: config.review.exclude.map(expandEnv),
      context: {
        ...config.review.context,
        documents: config.review.context.documents.map(expandEnv),
      },
      staticAnalysis: {
        ...config.review.staticAnalysis,
        commands: config.review.staticAnalysis.commands.map((command) => ({
          ...command,
          command: expandEnv(command.command),
        })),
      },
    },
    qa: {
      ...config.qa,
      command: expandEnv(config.qa.command),
      url: expandEnv(config.qa.url),
    },
  };
}

function expandEnv<T extends string | undefined>(value: T): T {
  if (!value) {
    return value;
  }

  return value.replace(/\$\{([A-Z0-9_]+)\}/g, (_, name: string) => process.env[name] ?? "") as T;
}

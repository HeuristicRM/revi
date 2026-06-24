import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import type { AppConfig } from "./types.js";

const severitySchema = z.enum(["low", "medium", "high", "critical"]);
const openRouterProviderSortSchema = z.enum(["price", "throughput", "latency"]);

const staticAnalysisCommandSchema = z.object({
  name: z.string().min(1),
  command: z.string().min(1),
  timeoutMs: z.number().int().positive().default(120_000),
  required: z.boolean().default(true),
});

const configSchema = z.object({
  provider: z.enum(["openrouter", "mock"]).default("openrouter"),
  model: z.string().min(1).default("~openai/gpt-latest"),
  openrouter: z
    .object({
      providerSort: openRouterProviderSortSchema.optional(),
      maxPrice: z
        .object({
          prompt: z.number().positive().optional(),
          completion: z.number().positive().optional(),
          request: z.number().positive().optional(),
          image: z.number().positive().optional(),
        })
        .optional(),
    })
    .default({}),
  failOn: severitySchema.default("high"),
  maxDiffBytes: z.number().int().positive().default(180_000),
  review: z
    .object({
      base: z.string().min(1).optional(),
      include: z.array(z.string()).default(["**/*"]),
      exclude: z.array(z.string()).default(["package-lock.json", "dist/**", "coverage/**"]),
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
    openrouter: {
      ...config.openrouter,
      providerSort: openRouterProviderSortSchema
        .optional()
        .parse(process.env.REVI_OPENROUTER_PROVIDER_SORT ?? config.openrouter.providerSort),
      maxPrice: applyOpenRouterMaxPriceEnv(config.openrouter.maxPrice),
    },
    review: {
      ...config.review,
      base: expandEnv(config.review.base),
      include: config.review.include.map(expandEnv),
      exclude: config.review.exclude.map(expandEnv),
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

function applyOpenRouterMaxPriceEnv(
  maxPrice: AppConfig["openrouter"]["maxPrice"],
): AppConfig["openrouter"]["maxPrice"] {
  return compactMaxPrice({
    ...maxPrice,
    prompt: numberFromEnv("REVI_OPENROUTER_MAX_PROMPT_PRICE", maxPrice?.prompt),
    completion: numberFromEnv("REVI_OPENROUTER_MAX_COMPLETION_PRICE", maxPrice?.completion),
    request: numberFromEnv("REVI_OPENROUTER_MAX_REQUEST_PRICE", maxPrice?.request),
    image: numberFromEnv("REVI_OPENROUTER_MAX_IMAGE_PRICE", maxPrice?.image),
  });
}

function numberFromEnv(name: string, fallback: number | undefined): number | undefined {
  const value = process.env[name];
  return value ? Number(value) : fallback;
}

function compactMaxPrice(
  maxPrice: AppConfig["openrouter"]["maxPrice"],
): AppConfig["openrouter"]["maxPrice"] {
  if (!maxPrice) {
    return undefined;
  }

  const compact = Object.fromEntries(
    Object.entries(maxPrice).filter(([, value]) => typeof value === "number"),
  ) as AppConfig["openrouter"]["maxPrice"];

  return compact && Object.keys(compact).length > 0 ? compact : undefined;
}

function expandEnv<T extends string | undefined>(value: T): T {
  if (!value) {
    return value;
  }

  return value.replace(/\$\{([A-Z0-9_]+)\}/g, (_, name: string) => process.env[name] ?? "") as T;
}

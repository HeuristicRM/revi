import { execFileSync } from "node:child_process";
import { truncateMiddle } from "./shell.js";

export type DiffOptions = {
  base?: string | undefined;
  include?: string[] | undefined;
  exclude?: string[] | undefined;
  maxBytes: number;
};

export type DiffContext = {
  base: string;
  head: string;
  diff: string;
};

export function collectDiff(options: DiffOptions): DiffContext {
  const base = options.base ?? inferBaseRef();
  const head = git(["rev-parse", "--short", "HEAD"]).trim();
  const diff = git([
    "diff",
    "--no-ext-diff",
    "--find-renames",
    "--unified=80",
    `${base}...HEAD`,
    "--",
    ...pathspecs(options.include, options.exclude),
  ]);

  return {
    base,
    head,
    diff: truncateMiddle(diff, options.maxBytes),
  };
}

function inferBaseRef(): string {
  const baseRef = process.env.GITHUB_BASE_REF;
  if (baseRef) {
    return `origin/${baseRef}`;
  }

  return "origin/main";
}

function pathspecs(include: string[] = ["**/*"], exclude: string[] = []): string[] {
  const includes = include.length === 0 ? ["**/*"] : include;
  return [...includes.map(toPathspec), ...exclude.map((pattern) => `:(exclude,glob)${pattern}`)];
}

function toPathspec(pattern: string): string {
  if (pattern === "**/*") {
    return ".";
  }

  if (pattern.includes("*")) {
    return `:(glob)${pattern}`;
  }

  return pattern;
}

function git(args: string[]): string {
  try {
    return execFileSync("git", args, {
      encoding: "utf8",
      maxBuffer: 10 * 1024 * 1024,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`git ${args.join(" ")} failed: ${message}`);
  }
}

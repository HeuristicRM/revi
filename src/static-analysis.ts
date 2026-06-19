import { existsSync, readFileSync } from "node:fs";
import { runCommand } from "./shell.js";
import type { StaticAnalysisCommand, StaticAnalysisResult } from "./types.js";

type StaticAnalysisConfig = {
  enabled: boolean;
  autoDetect: boolean;
  commands: StaticAnalysisCommand[];
};

type PackageJson = {
  packageManager?: string;
  scripts?: Record<string, string>;
};

const deterministicScripts: Array<Pick<StaticAnalysisCommand, "name" | "timeoutMs" | "required">> =
  [
    { name: "typecheck", timeoutMs: 120_000, required: true },
    { name: "lint", timeoutMs: 120_000, required: true },
  ];

export function planStaticAnalysis(config: StaticAnalysisConfig): StaticAnalysisCommand[] {
  if (!config.enabled) {
    return [];
  }

  const commands = [...config.commands];
  if (config.autoDetect) {
    commands.push(...autoDetectedCommands());
  }

  return dedupeCommands(commands);
}

export async function runStaticAnalysis(
  commands: StaticAnalysisCommand[],
): Promise<StaticAnalysisResult[]> {
  const results: StaticAnalysisResult[] = [];

  for (const command of commands) {
    const result = await runCommand(command.command, command.timeoutMs);
    results.push({
      ...command,
      status: result.timedOut ? "timed_out" : result.exitCode === 0 ? "passed" : "failed",
      exitCode: result.exitCode,
      stdout: result.stdout,
      stderr: result.stderr,
      durationMs: result.durationMs,
    });
  }

  return results;
}

export function hasRequiredStaticFailure(results: StaticAnalysisResult[]): boolean {
  return results.some((result) => result.required && result.status !== "passed");
}

function autoDetectedCommands(): StaticAnalysisCommand[] {
  const packageJson = readPackageJson();
  if (!packageJson?.scripts) {
    return [];
  }

  const runner = packageRunner(packageJson);
  return deterministicScripts
    .filter((script) => Boolean(packageJson.scripts?.[script.name]))
    .map((script) => ({
      ...script,
      command: `${runner} run ${script.name}`,
    }));
}

function readPackageJson(): PackageJson | undefined {
  if (!existsSync("package.json")) {
    return undefined;
  }

  return JSON.parse(readFileSync("package.json", "utf8")) as PackageJson;
}

function packageRunner(packageJson: PackageJson): string {
  const packageManager = packageJson.packageManager?.split("@")[0];
  if (packageManager) {
    return packageManager;
  }

  if (existsSync("bun.lock")) {
    return "bun";
  }

  if (existsSync("pnpm-lock.yaml")) {
    return "pnpm";
  }

  if (existsSync("yarn.lock")) {
    return "yarn";
  }

  return "npm";
}

function dedupeCommands(commands: StaticAnalysisCommand[]): StaticAnalysisCommand[] {
  const seen = new Set<string>();
  return commands.filter((command) => {
    const key = command.name;
    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

import { spawn } from "node:child_process";

export type CommandResult = {
  command: string;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  durationMs: number;
  timedOut: boolean;
};

export async function runCommand(command: string, timeoutMs: number): Promise<CommandResult> {
  const startedAt = Date.now();
  const child = spawn(command, {
    shell: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: process.env,
  });

  let stdout = "";
  let stderr = "";
  let timedOut = false;

  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => {
    stdout += chunk;
  });
  child.stderr.on("data", (chunk: string) => {
    stderr += chunk;
  });

  const timeout = setTimeout(() => {
    timedOut = true;
    child.kill("SIGTERM");
  }, timeoutMs);

  const exitCode = await new Promise<number | null>((resolvePromise, reject) => {
    child.on("error", reject);
    child.on("close", resolvePromise);
  });

  clearTimeout(timeout);

  return {
    command,
    exitCode,
    stdout: truncateMiddle(stdout, 24_000),
    stderr: truncateMiddle(stderr, 24_000),
    durationMs: Date.now() - startedAt,
    timedOut,
  };
}

export function truncateMiddle(value: string, maxBytes: number): string {
  const bytes = Buffer.byteLength(value);
  if (bytes <= maxBytes) {
    return value;
  }

  const keep = Math.floor(maxBytes / 2);
  return `${value.slice(0, keep)}\n\n...[truncated ${bytes - maxBytes} bytes]...\n\n${value.slice(
    -keep,
  )}`;
}

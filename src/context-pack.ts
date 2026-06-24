import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { truncateMiddle } from "./shell.js";
import type { ContextDocument, ReviewContextPack } from "./types.js";

export type ContextPackOptions = {
  enabled: boolean;
  base?: string | undefined;
  documents: string[];
  maxBytes: number;
};

type GithubEvent = {
  pull_request?: {
    title?: string;
    body?: string | null;
    html_url?: string;
    labels?: Array<{ name?: string }>;
  };
};

export function collectContextPack(options: ContextPackOptions): ReviewContextPack {
  if (!options.enabled) {
    return {
      changedFiles: [],
      documents: [],
    };
  }

  return trimContextPack(
    {
      changedFiles: collectChangedFiles(options.base),
      documents: collectDocuments(options.documents),
      pullRequest: collectPullRequest(),
    },
    options.maxBytes,
  );
}

function collectChangedFiles(base?: string): string[] {
  const diffBase = base ?? inferBaseRef();
  try {
    return execFileSync("git", ["diff", "--name-only", `${diffBase}...HEAD`], {
      encoding: "utf8",
      maxBuffer: 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    })
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

function collectDocuments(paths: string[]): ContextDocument[] {
  return paths
    .filter((path) => existsSync(path))
    .map((path) => ({
      path,
      content: readFileSync(path, "utf8"),
    }));
}

function collectPullRequest(): ReviewContextPack["pullRequest"] {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath || !existsSync(eventPath)) {
    return undefined;
  }

  const event = JSON.parse(readFileSync(eventPath, "utf8")) as GithubEvent;
  const pullRequest = event.pull_request;
  if (!pullRequest) {
    return undefined;
  }

  return {
    title: pullRequest.title,
    body: pullRequest.body ?? undefined,
    url: pullRequest.html_url,
    labels: pullRequest.labels?.map((label) => label.name).filter(isString) ?? [],
  };
}

function isString(value: string | undefined): value is string {
  return typeof value === "string";
}

function inferBaseRef(): string {
  const baseRef = process.env.GITHUB_BASE_REF;
  return baseRef ? `origin/${baseRef}` : "origin/master";
}

function trimContextPack(pack: ReviewContextPack, maxBytes: number): ReviewContextPack {
  const documents: ContextDocument[] = [];
  let usedBytes = Buffer.byteLength(JSON.stringify({ ...pack, documents: [] }));

  for (const document of pack.documents) {
    const remainingBytes = Math.max(maxBytes - usedBytes, 0);
    if (remainingBytes === 0) {
      break;
    }

    const content = truncateMiddle(document.content, remainingBytes);
    usedBytes += Buffer.byteLength(content);
    documents.push({
      ...document,
      content,
    });
  }

  return {
    ...pack,
    documents,
  };
}

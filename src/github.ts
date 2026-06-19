import { appendFileSync, existsSync, readFileSync } from "node:fs";
import * as github from "@actions/github";

export type PublishOptions = {
  body: string;
  marker: string;
  comment: boolean;
  summary: boolean;
};

export async function publishGithubOutput(options: PublishOptions): Promise<void> {
  if (options.summary) {
    appendSummary(options.body);
  }

  if (options.comment) {
    await upsertComment(options.marker, options.body);
  }
}

function appendSummary(body: string): void {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) {
    return;
  }

  appendFileSync(summaryPath, `${body}\n`, "utf8");
}

async function upsertComment(marker: string, body: string): Promise<void> {
  const token = process.env.REVI_GITHUB_TOKEN ?? process.env.GITHUB_TOKEN;
  const eventPath = process.env.GITHUB_EVENT_PATH;
  const repository = process.env.GITHUB_REPOSITORY;
  if (!token || !eventPath || !repository || !existsSync(eventPath)) {
    return;
  }

  const event = JSON.parse(readFileSync(eventPath, "utf8")) as {
    pull_request?: { number?: number };
  };
  const issueNumber = event.pull_request?.number;
  if (!issueNumber) {
    return;
  }

  const [owner, repo] = repository.split("/");
  if (!owner || !repo) {
    return;
  }

  const octokit = github.getOctokit(token);
  const comments = await octokit.rest.issues.listComments({
    owner,
    repo,
    issue_number: issueNumber,
    per_page: 100,
  });
  const existing = comments.data.find((comment) => comment.body?.includes(marker));

  if (existing) {
    await octokit.rest.issues.updateComment({
      owner,
      repo,
      comment_id: existing.id,
      body,
    });
    return;
  }

  await octokit.rest.issues.createComment({
    owner,
    repo,
    issue_number: issueNumber,
    body,
  });
}

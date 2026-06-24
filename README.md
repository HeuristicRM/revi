# Revi

Revi is an OpenRouter-powered PR review and QA agent designed to run in CI.

The first version is a TypeScript CLI with two commands:

- `revi review`: reviews the current PR diff and emits a structured markdown report.
- `revi qa`: runs a repo-native QA command, captures the result, and asks the model for a concise failure analysis and risk assessment.

## Stack

- Bun 1.3 and strict TypeScript for a fast CI CLI runtime.
- OpenRouter as the default model gateway via `OPENROUTER_API_KEY`.
- GitHub Actions for PR summaries and optional sticky PR comments.
- Playwright-friendly QA command wrapping, without forcing every consumer repo to depend on Playwright.
- Biome, Bun test, and Bun build for fast linting, tests, and packaging.

PR review is deterministic-first: Revi auto-detects `typecheck` and `lint` scripts from `package.json`, runs them before the model, includes their output in the PR report, and fails CI on required static-analysis failures. OpenRouter is then used through its OpenAI-compatible chat completions API and JSON-schema `response_format` for reasoning over the diff and deterministic evidence.

Revi also builds a bounded context pack before model review. It includes PR metadata, changed files, and configured repository guidance documents, so model findings are grounded in the project’s actual rules instead of raw diff hunks alone.

## Quick Start

```bash
bun install
cp .env.example .env
bun run build
OPENROUTER_API_KEY=... bun run dev -- review --base origin/main
```

Use dry-run mode to validate wiring without a model call:

```bash
bun run dev -- review --dry-run
bun run dev -- qa --dry-run --command "bun test"
```

## CI Usage

Add `OPENROUTER_API_KEY` as a repository secret, then copy one of the workflows in `.github/workflows/` into a target repository.

For web QA, point `revi qa` at the command that already proves your app works:

```yaml
- name: Run Revi QA
  run: bunx @heuristicrm/revi qa --command "bunx playwright test" --url "$PREVIEW_URL"
  env:
    OPENROUTER_API_KEY: ${{ secrets.OPENROUTER_API_KEY }}
    GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

The workflow intentionally uses `pull_request`, not `pull_request_target`, so untrusted fork code does not run with elevated repository privileges.

## Configuration

Create `revi.config.json` at the repository root:

```json
{
  "provider": "openrouter",
  "model": "~openai/gpt-latest",
  "failOn": "high",
  "review": {
    "base": "origin/main",
    "exclude": ["bun.lock", "package-lock.json", "dist/**"],
    "context": {
      "enabled": true,
      "maxBytes": 60000,
      "documents": ["README.md", "AGENTS.md", "CONTRIBUTING.md", "CODEOWNERS"]
    },
    "staticAnalysis": {
      "enabled": true,
      "autoDetect": true,
      "commands": [
        {
          "name": "dead-code",
          "command": "bunx knip --production",
          "timeoutMs": 120000,
          "required": false
        }
      ]
    }
  },
  "qa": {
    "command": "bunx playwright test",
    "url": "${PREVIEW_URL}"
  },
  "github": {
    "comment": true,
    "summary": true
  }
}
```

Environment variables override config values:

- `OPENROUTER_API_KEY`: required for live model calls.
- `REVI_MODEL`: OpenRouter model slug or alias.
- `REVI_GITHUB_TOKEN` or `GITHUB_TOKEN`: enables PR comments.

## Development

```bash
bun install
bun run check
```

The provider layer supports a mock mode for tests and local CI:

```bash
bun run dev -- review --provider mock
```

Skip deterministic review checks only when debugging the agent itself:

```bash
bun run dev -- review --skip-static-analysis
```

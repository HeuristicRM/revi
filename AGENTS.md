# Agent Notes

- This is a Bun 1.3, TypeScript, ESM CLI project.
- Run `bun run check` before considering code ready.
- Keep provider-specific logic under `src/providers/`; agent prompts and result schemas should stay provider-agnostic.
- Do not commit `.env` or API keys. Use `OPENROUTER_API_KEY` for live model calls.
- Prefer small, typed result objects that can render to Markdown and GitHub summaries.

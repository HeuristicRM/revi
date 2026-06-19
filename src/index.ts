#!/usr/bin/env bun
import { Command } from "commander";
import { qaCommand } from "./commands/qa.js";
import { reviewCommand } from "./commands/review.js";

const program = new Command()
  .name("revi")
  .description("OpenRouter-powered PR review and QA agent for CI")
  .version("0.1.0");

program.addCommand(reviewCommand());
program.addCommand(qaCommand());

program.parseAsync(process.argv).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`revi: ${message}`);
  process.exitCode = 1;
});

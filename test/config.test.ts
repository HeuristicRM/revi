import { describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defaultConfig, loadConfig } from "../src/config.js";

describe("defaultConfig", () => {
  it("defaults to OpenRouter", () => {
    const config = defaultConfig();

    expect(config.provider).toBe("openrouter");
    expect(config.model).toBe("~openai/gpt-latest");
    expect(config.failOn).toBe("high");
  });

  it("expands environment placeholders", () => {
    process.env.PREVIEW_URL = "https://preview.example";
    const dir = mkdtempSync(join(tmpdir(), "revi-config-"));
    const configPath = join(dir, "revi.config.json");

    writeFileSync(
      configPath,
      JSON.stringify({
        qa: {
          url: "$" + "{PREVIEW_URL}",
        },
      }),
    );

    const config = loadConfig(configPath);

    expect(config.qa.url).toBe("https://preview.example");
    rmSync(dir, { recursive: true, force: true });
    delete process.env.PREVIEW_URL;
  });
});

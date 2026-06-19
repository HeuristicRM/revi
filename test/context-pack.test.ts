import { describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { collectContextPack } from "../src/context-pack.js";

describe("collectContextPack", () => {
  it("loads configured repository guidance documents", () => {
    const previousCwd = process.cwd();
    const dir = mkdtempSync(join(tmpdir(), "revi-context-"));

    process.chdir(dir);
    writeFileSync("README.md", "# Test repo");

    const pack = collectContextPack({
      enabled: true,
      documents: ["README.md", "MISSING.md"],
      maxBytes: 10_000,
    });

    expect(pack.documents).toEqual([{ path: "README.md", content: "# Test repo" }]);

    process.chdir(previousCwd);
    rmSync(dir, { recursive: true, force: true });
  });

  it("can be disabled", () => {
    const pack = collectContextPack({
      enabled: false,
      documents: ["README.md"],
      maxBytes: 10_000,
    });

    expect(pack).toEqual({ changedFiles: [], documents: [] });
  });
});

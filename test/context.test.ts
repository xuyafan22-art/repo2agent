import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, expect, it } from "vitest";
import { emitAgentFiles } from "../src/emit.js";
import { createContextPack } from "../src/index.js";
import { renderMarkdown } from "../src/render.js";

describe("repo2agent", () => {
  it("detects a small TypeScript repository", async () => {
    const root = join(tmpdir(), `repo2agent-${Date.now()}`);
    await mkdir(join(root, "src"), { recursive: true });
    await writeFile(
      join(root, "package.json"),
      JSON.stringify({
        scripts: { test: "vitest run" },
        dependencies: { react: "^19.0.0" },
        devDependencies: { typescript: "^5.8.0" }
      }),
      "utf8"
    );
    await writeFile(join(root, "tsconfig.json"), "{}", "utf8");
    await writeFile(join(root, "src", "index.ts"), "// TODO: ship it\nexport const ok = true;\n", "utf8");

    const context = await createContextPack(root, {
      target: "codex",
      task: "ship TypeScript entry point",
      budget: 4000
    });
    const markdown = renderMarkdown(context);

    expect(context.target).toBe("codex");
    expect(context.task).toBe("ship TypeScript entry point");
    expect(context.stack).toContain("Node.js");
    expect(context.stack).toContain("TypeScript");
    expect(context.stack).toContain("React");
    expect(context.scripts.test).toBe("vitest run");
    expect(context.recommendedCommands).toContain("npm install");
    expect(context.recommendedCommands).toContain("npm run test");
    expect(context.focusFiles.map((file) => file.path)).toContain("src/index.ts");
    expect(context.todos[0]).toMatchObject({ file: "src/index.ts", line: 1 });
    expect(markdown).toContain("Agent Handoff");
    expect(markdown).toContain("Target: codex");
    expect(markdown).toContain("Handoff Prompt");
  });

  it("emits agent config files without overwriting by default", async () => {
    const root = join(tmpdir(), `repo2agent-emit-${Date.now()}`);
    await mkdir(root, { recursive: true });
    await writeFile(
      join(root, "package.json"),
      JSON.stringify({
        scripts: { build: "tsc", test: "vitest run" },
        devDependencies: { typescript: "^5.8.0" }
      }),
      "utf8"
    );
    await writeFile(join(root, "AGENTS.md"), "custom rules\n", "utf8");

    const context = await createContextPack(root, { task: "prepare agent rules" });
    const results = await emitAgentFiles(context, "all");

    expect(results).toContainEqual({
      target: "codex",
      path: "AGENTS.md",
      status: "skipped",
      reason: "file already exists; pass --force to overwrite"
    });
    expect(results).toContainEqual({ target: "claude", path: "CLAUDE.md", status: "created" });
    expect(results).toContainEqual({ target: "cursor", path: ".cursor/rules/repo2agent.mdc", status: "created" });
    expect(await readFile(join(root, "AGENTS.md"), "utf8")).toBe("custom rules\n");
    expect(await readFile(join(root, "CLAUDE.md"), "utf8")).toContain("prepare agent rules");
    expect(await readFile(join(root, ".cursor", "rules", "repo2agent.mdc"), "utf8")).toContain("alwaysApply: true");
  });
});

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, expect, it } from "vitest";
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
});

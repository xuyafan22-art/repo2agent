import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import type { EmitResult, EmitTarget, RepoContext } from "./types.js";

const TARGET_FILES: Record<Exclude<EmitTarget, "all">, string> = {
  codex: "AGENTS.md",
  claude: "CLAUDE.md",
  cursor: ".cursor/rules/repo2agent.mdc"
};

export async function emitAgentFiles(context: RepoContext, emit: EmitTarget, force = false): Promise<EmitResult[]> {
  const targets = emit === "all" ? (["codex", "claude", "cursor"] as const) : [emit];
  const results: EmitResult[] = [];

  for (const target of targets) {
    const relativePath = TARGET_FILES[target];
    const absolutePath = join(context.root, relativePath);

    if (!force && existsSync(absolutePath)) {
      results.push({
        target,
        path: relativePath,
        status: "skipped",
        reason: "file already exists; pass --force to overwrite"
      });
      continue;
    }

    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, renderAgentFile(context, target), "utf8");
    results.push({ target, path: relativePath, status: "created" });
  }

  return results;
}

function renderAgentFile(context: RepoContext, target: Exclude<EmitTarget, "all">): string {
  const title = target === "cursor" ? "---\ndescription: repo2agent generated project rules\nalwaysApply: true\n---\n\n# repo2agent Rules" : `# ${targetFileTitle(target)}`;
  const lines: string[] = [title, ""];

  lines.push("## Project");
  lines.push(`- Name: ${context.name}`);
  lines.push(`- Stack: ${context.stack.length ? context.stack.join(", ") : "Unknown"}`);
  if (context.task) {
    lines.push(`- Current task: ${context.task}`);
  }
  lines.push("");

  lines.push("## Start Here");
  if (context.focusFiles.length === 0) {
    lines.push("- Inspect the repository structure before editing.");
  } else {
    context.focusFiles.slice(0, 12).forEach((file) => {
      lines.push(`- Read \`${file.path}\`: ${file.reason}`);
    });
  }
  lines.push("");

  lines.push("## Verification");
  if (context.recommendedCommands.length === 0) {
    lines.push("- Identify the project's build or test command before changing behavior.");
  } else {
    context.recommendedCommands.forEach((command) => lines.push(`- Run \`${command}\``));
  }
  lines.push("");

  lines.push("## Working Rules");
  targetRules(target).forEach((rule) => lines.push(`- ${rule}`));
  lines.push("");

  return `${lines.join("\n")}\n`;
}

function targetFileTitle(target: Exclude<EmitTarget, "all">): string {
  if (target === "codex") return "AGENTS.md";
  if (target === "claude") return "CLAUDE.md";
  return "Cursor Rules";
}

function targetRules(target: Exclude<EmitTarget, "all">): string[] {
  const shared = [
    "Prefer existing project patterns over new abstractions.",
    "Keep changes scoped to the requested task.",
    "Report changed files and verification results."
  ];

  if (target === "codex") {
    return ["Use shell commands for inspection and verification.", ...shared];
  }

  if (target === "claude") {
    return ["Ask only for missing product requirements that block implementation.", ...shared];
  }

  return ["Keep generated edits aligned with the focus files pinned in context.", ...shared];
}

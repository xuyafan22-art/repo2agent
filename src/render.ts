import type { RepoContext } from "./types.js";

export function renderJson(context: RepoContext): string {
  return `${JSON.stringify(context, null, 2)}\n`;
}

export function renderMarkdown(context: RepoContext): string {
  const lines: string[] = [];

  lines.push(`# Agent Handoff: ${context.name}`);
  lines.push("");
  lines.push(`Generated: ${context.generatedAt}`);
  lines.push(`Root: ${context.root}`);
  lines.push(`Target: ${context.target}`);
  lines.push(`Focus budget: ~${context.budget} tokens`);
  if (context.task) {
    lines.push(`Task: ${context.task}`);
  }
  lines.push("");

  section(lines, "Stack", context.stack.length ? context.stack : ["Unknown"]);

  lines.push("## Recommended Start");
  targetAdvice(context.target).forEach((item) => lines.push(`- ${item}`));
  lines.push("");

  section(lines, "Recommended Commands", context.recommendedCommands);

  lines.push("## Focus Files");
  if (context.focusFiles.length === 0) {
    lines.push("- None detected");
  } else {
    context.focusFiles.forEach((file) => lines.push(`- \`${file.path}\` (${formatBytes(file.size)}): ${file.reason}`));
  }
  lines.push("");

  lines.push("## Scripts");
  const scriptEntries = Object.entries(context.scripts);
  if (scriptEntries.length === 0) {
    lines.push("- None detected");
  } else {
    scriptEntries.forEach(([name, command]) => lines.push(`- \`${name}\`: \`${command}\``));
  }
  lines.push("");

  section(lines, "Dependencies", context.dependencies.slice(0, 80));
  section(lines, "Important Files", context.importantFiles);

  lines.push("## TODO / FIXME");
  if (context.todos.length === 0) {
    lines.push("- None detected");
  } else {
    context.todos.forEach((todo) => lines.push(`- \`${todo.file}:${todo.line}\` ${todo.text}`));
  }
  lines.push("");

  lines.push("## File Tree");
  context.files.forEach((file) => lines.push(`- \`${file.path}\` (${formatBytes(file.size)})`));
  lines.push("");

  lines.push("## Handoff Prompt");
  lines.push("");
  lines.push(buildPrompt(context));
  lines.push("");

  return `${lines.join("\n")}\n`;
}

function targetAdvice(target: RepoContext["target"]): string[] {
  if (target === "codex") {
    return [
      "Inspect focus files before editing.",
      "Use shell commands to verify scripts and tests.",
      "Keep changes scoped and report exact files changed."
    ];
  }

  if (target === "claude") {
    return [
      "Read focus files first, then ask only for missing product requirements.",
      "Prefer concise implementation notes over broad architecture rewrites.",
      "Use the recommended commands as verification gates."
    ];
  }

  if (target === "cursor") {
    return [
      "Pin focus files in context before generating edits.",
      "Use repository scripts for build and test feedback.",
      "Prefer existing project patterns over new abstractions."
    ];
  }

  return [
    "Read focus files before editing.",
    "Prefer the detected stack and existing scripts.",
    "Run recommended verification commands after changes."
  ];
}

function buildPrompt(context: RepoContext): string {
  const task = context.task ? `The current task is: ${context.task}. ` : "";
  return `${task}Use this handoff as the starting context. Read the focus files first, preserve existing project conventions, and verify with the recommended commands before reporting completion.`;
}

function section(lines: string[], title: string, items: string[]): void {
  lines.push(`## ${title}`);
  if (items.length === 0) {
    lines.push("- None detected");
  } else {
    items.forEach((item) => lines.push(`- ${item}`));
  }
  lines.push("");
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

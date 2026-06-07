import type { RepoContext } from "./types.js";

export function renderJson(context: RepoContext): string {
  return `${JSON.stringify(context, null, 2)}\n`;
}

export function renderMarkdown(context: RepoContext): string {
  const lines: string[] = [];

  lines.push(`# Agent Context: ${context.name}`);
  lines.push("");
  lines.push(`Generated: ${context.generatedAt}`);
  lines.push(`Root: ${context.root}`);
  lines.push("");

  section(lines, "Stack", context.stack.length ? context.stack : ["Unknown"]);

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

  lines.push("## Suggested Agent Prompt");
  lines.push("");
  lines.push("Use the repository context above before editing. Prefer the existing stack, scripts, and file layout. Start by reading the important files and run the listed test/build scripts after changes.");
  lines.push("");

  return `${lines.join("\n")}\n`;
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

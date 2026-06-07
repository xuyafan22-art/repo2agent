#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { emitAgentFiles } from "./emit.js";
import { createContextPack } from "./index.js";
import { renderJson, renderMarkdown } from "./render.js";
import type { AgentTarget, CliOptions, EmitTarget } from "./types.js";

const TARGETS = new Set<AgentTarget>(["generic", "codex", "claude", "cursor"]);
const EMIT_TARGETS = new Set<EmitTarget>(["codex", "claude", "cursor", "all"]);

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    root: process.cwd(),
    json: false,
    maxFiles: 300,
    target: "generic",
    budget: 16_000,
    force: false
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--json") {
      options.json = true;
      continue;
    }

    if (arg === "--out") {
      options.out = argv[index + 1];
      index += 1;
      continue;
    }

    if (arg === "--max-files") {
      options.maxFiles = Number(argv[index + 1] ?? options.maxFiles);
      index += 1;
      continue;
    }

    if (arg === "--target") {
      const target = argv[index + 1] as AgentTarget | undefined;
      if (!target || !TARGETS.has(target)) {
        throw new Error("--target must be one of: generic, codex, claude, cursor");
      }
      options.target = target;
      index += 1;
      continue;
    }

    if (arg === "--task") {
      options.task = argv[index + 1];
      index += 1;
      continue;
    }

    if (arg === "--budget") {
      options.budget = Number(argv[index + 1] ?? options.budget);
      index += 1;
      continue;
    }

    if (arg === "--emit") {
      const emit = argv[index + 1] as EmitTarget | undefined;
      if (!emit || !EMIT_TARGETS.has(emit)) {
        throw new Error("--emit must be one of: codex, claude, cursor, all");
      }
      options.emit = emit;
      index += 1;
      continue;
    }

    if (arg === "--force") {
      options.force = true;
      continue;
    }

    if (arg === "-h" || arg === "--help") {
      printHelp();
      process.exit(0);
    }

    if (!arg.startsWith("-")) {
      options.root = resolve(arg);
    }
  }

  if (!Number.isFinite(options.maxFiles) || options.maxFiles < 1) {
    throw new Error("--max-files must be a positive number");
  }

  if (!Number.isFinite(options.budget) || options.budget < 1000) {
    throw new Error("--budget must be at least 1000");
  }

  return options;
}

function printHelp(): void {
  console.log(`repo2agent

Usage:
  repo2agent [path] [--out agent-context.md] [--json]
  repo2agent --target codex --task "fix auth bug" --budget 20000
  repo2agent --emit all --force

Options:
  --out <file>       Write output to a file
  --json             Print JSON instead of Markdown
  --target <name>    generic, codex, claude, or cursor
  --task <text>      Add task-specific handoff context
  --budget <n>       Approximate token budget for focus files
  --emit <name>      Create AGENTS.md, CLAUDE.md, Cursor rules, or all
  --force            Overwrite files created by --emit
  --max-files <n>    Limit scanned files
  -h, --help         Show help`);
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const context = await createContextPack(options.root, {
    maxFiles: options.maxFiles,
    target: options.target,
    task: options.task,
    budget: options.budget
  });

  if (options.emit) {
    const results = await emitAgentFiles(context, options.emit, options.force);
    results.forEach((result) => {
      const suffix = result.reason ? ` (${result.reason})` : "";
      console.error(`${result.status}: ${result.path}${suffix}`);
    });
  }

  const output = options.json ? renderJson(context) : renderMarkdown(context);

  if (options.out) {
    await writeFile(resolve(options.out), output, "utf8");
    return;
  }

  process.stdout.write(output);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`repo2agent: ${message}`);
  process.exit(1);
});

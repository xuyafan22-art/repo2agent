#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createContextPack } from "./index.js";
import { renderJson, renderMarkdown } from "./render.js";
import type { CliOptions } from "./types.js";

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    root: process.cwd(),
    json: false,
    maxFiles: 120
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

  return options;
}

function printHelp(): void {
  console.log(`repo2agent

Usage:
  repo2agent [path] [--out agent-context.md] [--json] [--max-files 120]

Options:
  --out <file>       Write output to a file
  --json             Print JSON instead of Markdown
  --max-files <n>    Limit listed files
  -h, --help         Show help`);
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const context = await createContextPack(options.root, { maxFiles: options.maxFiles });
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

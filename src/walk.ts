import { readdir, stat } from "node:fs/promises";
import { join, relative } from "node:path";
import type { FileEntry } from "./types.js";

const IGNORED_DIRS = new Set([
  ".git",
  ".hg",
  ".svn",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".next",
  ".nuxt",
  ".turbo",
  ".cache",
  "__pycache__",
  ".venv",
  "venv",
  "target"
]);

export async function walkFiles(root: string, maxFiles: number): Promise<FileEntry[]> {
  const files: FileEntry[] = [];
  await walk(root, root, files, maxFiles);
  return files;
}

async function walk(root: string, current: string, files: FileEntry[], maxFiles: number): Promise<void> {
  if (files.length >= maxFiles) return;

  const entries = await readdir(current, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (files.length >= maxFiles) return;

    const fullPath = join(current, entry.name);

    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) {
        await walk(root, fullPath, files, maxFiles);
      }
      continue;
    }

    if (!entry.isFile()) continue;

    const info = await stat(fullPath);
    files.push({
      path: relative(root, fullPath).replaceAll("\\", "/"),
      size: info.size
    });
  }
}

import { readFile, stat } from "node:fs/promises";
import { basename, join, relative } from "node:path";
import { walkFiles } from "./walk.js";
import type { FileEntry, RepoContext, TodoEntry } from "./types.js";

const IMPORTANT_FILE_NAMES = new Set([
  "package.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "package-lock.json",
  "tsconfig.json",
  "vite.config.ts",
  "next.config.js",
  "pyproject.toml",
  "requirements.txt",
  "Cargo.toml",
  "go.mod",
  "Dockerfile",
  "docker-compose.yml",
  "README.md",
  "AGENTS.md"
]);

const TEXT_EXTENSIONS = new Set([
  ".js",
  ".jsx",
  ".ts",
  ".tsx",
  ".mjs",
  ".cjs",
  ".py",
  ".go",
  ".rs",
  ".java",
  ".cs",
  ".php",
  ".rb",
  ".md",
  ".txt",
  ".json",
  ".toml",
  ".yaml",
  ".yml"
]);

type CreateOptions = {
  maxFiles?: number;
};

export async function createContextPack(root: string, options: CreateOptions = {}): Promise<RepoContext> {
  const rootStat = await stat(root);
  if (!rootStat.isDirectory()) {
    throw new Error(`${root} is not a directory`);
  }

  const maxFiles = options.maxFiles ?? 120;
  const files = (await walkFiles(root, maxFiles)).sort((a, b) => a.path.localeCompare(b.path));
  const importantFiles = files
    .filter((file) => IMPORTANT_FILE_NAMES.has(basename(file.path)))
    .map((file) => file.path);

  const packageInfo = await readPackageJson(root);
  const stack = detectStack(files, packageInfo);
  const todos = await findTodos(root, files);

  return {
    name: basename(root),
    root,
    generatedAt: new Date().toISOString(),
    stack,
    scripts: packageInfo?.scripts ?? {},
    dependencies: packageInfo?.dependencies ?? [],
    importantFiles,
    todos,
    files
  };
}

async function readPackageJson(root: string): Promise<{ scripts: Record<string, string>; dependencies: string[] } | undefined> {
  try {
    const raw = await readFile(join(root, "package.json"), "utf8");
    const pkg = JSON.parse(raw) as {
      scripts?: Record<string, string>;
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };

    return {
      scripts: pkg.scripts ?? {},
      dependencies: [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})].sort()
    };
  } catch {
    return undefined;
  }
}

function detectStack(files: FileEntry[], packageInfo?: { dependencies: string[] }): string[] {
  const paths = new Set(files.map((file) => file.path));
  const deps = new Set(packageInfo?.dependencies ?? []);
  const stack = new Set<string>();

  if (paths.has("package.json")) stack.add("Node.js");
  if (paths.has("tsconfig.json") || files.some((file) => file.path.endsWith(".ts") || file.path.endsWith(".tsx"))) stack.add("TypeScript");
  if (deps.has("react") || files.some((file) => file.path.endsWith(".jsx") || file.path.endsWith(".tsx"))) stack.add("React");
  if (deps.has("next")) stack.add("Next.js");
  if (deps.has("vite")) stack.add("Vite");
  if (paths.has("pyproject.toml") || paths.has("requirements.txt") || files.some((file) => file.path.endsWith(".py"))) stack.add("Python");
  if (paths.has("Cargo.toml") || files.some((file) => file.path.endsWith(".rs"))) stack.add("Rust");
  if (paths.has("go.mod") || files.some((file) => file.path.endsWith(".go"))) stack.add("Go");
  if (paths.has("Dockerfile") || paths.has("docker-compose.yml")) stack.add("Docker");

  return [...stack].sort();
}

async function findTodos(root: string, files: FileEntry[]): Promise<TodoEntry[]> {
  const results: TodoEntry[] = [];

  for (const file of files) {
    if (results.length >= 40 || !isTextLike(file.path) || file.size > 200_000) {
      continue;
    }

    try {
      const content = await readFile(join(root, file.path), "utf8");
      const lines = content.split(/\r?\n/);

      lines.forEach((line, index) => {
        if (results.length >= 40) return;
        if (/^\s*(?:\/\/|#|<!--|\/\*|\*)\s*\b(TODO|FIXME)\b/i.test(line)) {
          results.push({
            file: relative(root, join(root, file.path)).replaceAll("\\", "/"),
            line: index + 1,
            text: line.trim()
          });
        }
      });
    } catch {
      // Ignore files that cannot be read as UTF-8.
    }
  }

  return results;
}

function isTextLike(path: string): boolean {
  const dot = path.lastIndexOf(".");
  if (dot === -1) return false;
  return TEXT_EXTENSIONS.has(path.slice(dot));
}

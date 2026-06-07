import { readFile, stat } from "node:fs/promises";
import { basename, join, relative } from "node:path";
import { walkFiles } from "./walk.js";
import type { AgentTarget, FileEntry, FocusFile, RepoContext, TodoEntry } from "./types.js";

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
  target?: AgentTarget;
  task?: string;
  budget?: number;
};

export async function createContextPack(root: string, options: CreateOptions = {}): Promise<RepoContext> {
  const rootStat = await stat(root);
  if (!rootStat.isDirectory()) {
    throw new Error(`${root} is not a directory`);
  }

  const maxFiles = options.maxFiles ?? 120;
  const budget = options.budget ?? 16_000;
  const files = (await walkFiles(root, maxFiles)).sort((a, b) => a.path.localeCompare(b.path));
  const importantFiles = files
    .filter((file) => IMPORTANT_FILE_NAMES.has(basename(file.path)))
    .map((file) => file.path);

  const packageInfo = await readPackageJson(root);
  const stack = detectStack(files, packageInfo);
  const todos = await findTodos(root, files);
  const recommendedCommands = recommendCommands(packageInfo?.scripts ?? {});
  const focusFiles = pickFocusFiles(files, budget, options.task);

  return {
    name: basename(root),
    root,
    generatedAt: new Date().toISOString(),
    target: options.target ?? "generic",
    task: options.task,
    budget,
    stack,
    scripts: packageInfo?.scripts ?? {},
    recommendedCommands,
    dependencies: packageInfo?.dependencies ?? [],
    importantFiles,
    focusFiles,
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

function recommendCommands(scripts: Record<string, string>): string[] {
  const orderedNames = ["build", "test", "lint", "typecheck", "check", "dev", "start"];
  const commands: string[] = [];

  if (Object.keys(scripts).length > 0) {
    commands.push("npm install");
  }

  for (const name of orderedNames) {
    if (scripts[name]) {
      commands.push(`npm run ${name}`);
    }
  }

  return [...new Set(commands)];
}

function pickFocusFiles(files: FileEntry[], budget: number, task?: string): FocusFile[] {
  const taskTerms = (task ?? "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((term) => term.length >= 3);
  const scored = files
    .map((file) => scoreFile(file, taskTerms))
    .filter((file) => file.score > 0)
    .sort((a, b) => b.score - a.score || a.size - b.size);
  const picked: FocusFile[] = [];
  let used = 0;

  for (const file of scored) {
    const estimatedTokens = Math.max(1, Math.ceil(file.size / 4));
    if (picked.length > 0 && used + estimatedTokens > budget) {
      continue;
    }

    picked.push(file);
    used += estimatedTokens;

    if (picked.length >= 20) break;
  }

  return picked.sort((a, b) => a.path.localeCompare(b.path));
}

function scoreFile(file: FileEntry, taskTerms: string[]): FocusFile {
  const path = file.path;
  const lower = path.toLowerCase();
  let score = 0;
  const reasons: string[] = [];

  if (IMPORTANT_FILE_NAMES.has(basename(path))) {
    score += 80;
    reasons.push("project config");
  }

  if (/^(src|app|lib|server|api)\//.test(lower)) {
    score += 45;
    reasons.push("source entry area");
  }

  if (/(^|\/)(index|main|app|server|cli)\.(ts|tsx|js|jsx|py|go|rs)$/.test(lower)) {
    score += 70;
    reasons.push("likely entry point");
  }

  if (/(^|\/)(test|tests|__tests__|spec)\//.test(lower) || /\.(test|spec)\.(ts|tsx|js|jsx|py)$/.test(lower)) {
    score += 35;
    reasons.push("test coverage");
  }

  for (const term of taskTerms) {
    if (lower.includes(term)) {
      score += 30;
      reasons.push(`matches task term "${term}"`);
    }
  }

  if (file.size > 300_000) {
    score -= 80;
    reasons.push("large file");
  }

  return {
    ...file,
    score,
    reason: reasons.length > 0 ? [...new Set(reasons)].join(", ") : "low priority"
  };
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

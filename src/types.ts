export type CliOptions = {
  root: string;
  json: boolean;
  out?: string;
  maxFiles: number;
  target: AgentTarget;
  task?: string;
  budget: number;
  emit?: EmitTarget;
  force: boolean;
};

export type FileEntry = {
  path: string;
  size: number;
};

export type AgentTarget = "generic" | "codex" | "claude" | "cursor";

export type EmitTarget = "codex" | "claude" | "cursor" | "all";

export type TodoEntry = {
  file: string;
  line: number;
  text: string;
};

export type FocusFile = FileEntry & {
  reason: string;
  score: number;
};

export type RepoContext = {
  name: string;
  root: string;
  generatedAt: string;
  target: AgentTarget;
  task?: string;
  budget: number;
  stack: string[];
  scripts: Record<string, string>;
  recommendedCommands: string[];
  dependencies: string[];
  importantFiles: string[];
  focusFiles: FocusFile[];
  todos: TodoEntry[];
  files: FileEntry[];
};

export type EmitResult = {
  target: Exclude<EmitTarget, "all">;
  path: string;
  status: "created" | "skipped";
  reason?: string;
};

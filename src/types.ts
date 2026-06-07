export type CliOptions = {
  root: string;
  json: boolean;
  out?: string;
  maxFiles: number;
};

export type FileEntry = {
  path: string;
  size: number;
};

export type TodoEntry = {
  file: string;
  line: number;
  text: string;
};

export type RepoContext = {
  name: string;
  root: string;
  generatedAt: string;
  stack: string[];
  scripts: Record<string, string>;
  dependencies: string[];
  importantFiles: string[];
  todos: TodoEntry[];
  files: FileEntry[];
};

# repo2agent

Turn any repository into a focused handoff pack for AI coding agents.

`repo2agent` is not a full repo dumper. It scans a local codebase and writes the facts an AI coding agent needs before editing: stack, scripts, likely commands, focus files, TODOs, and a task-aware handoff prompt.

## Install

```bash
npm install -g repo-agent-pack
```

Or run locally:

```bash
npm install
npm run build
node dist/cli.js
```

## Usage

```bash
repo2agent
repo2agent --out agent-context.md
repo2agent --json
repo2agent --target codex --task "fix login redirect" --budget 20000
repo2agent --max-files 300
repo2agent ./path/to/repo
```

## Why

AI coding agents work better when they start with a clean handoff instead of a long, noisy file dump.

## Output

- project summary
- detected stack
- recommended commands
- task-aware focus files
- package scripts
- dependencies
- important files
- TODO and FIXME lines
- compact file tree

## Targets

```bash
repo2agent --target generic
repo2agent --target codex
repo2agent --target claude
repo2agent --target cursor
```

## License

MIT

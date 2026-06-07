# repo2agent

Turn any repository into a compact context pack for AI coding agents.

`repo2agent` scans a local codebase and writes the facts an AI coding agent usually needs first: structure, tech stack, scripts, dependencies, important files, TODOs, and likely next commands.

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
repo2agent --max-files 80
repo2agent ./path/to/repo
```

## Why

AI coding agents work better when they start with clean repository context instead of a long, noisy file dump.

## Output

- project summary
- detected stack
- package scripts
- dependencies
- important files
- TODO and FIXME lines
- compact file tree

## License

MIT

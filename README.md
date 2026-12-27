# rulesentry (`@ilhamxkyo/rulesentry`)

CLI for auditing AI coding agent instruction files (`.cursorrules`, `.cursor/rules/*.mdc`, `CLAUDE.md`, `copilot-instructions.md`, `.windsurfrules`, `.clinerules`, `AGENTS.md`) for rule conflicts, dead globs, token bloat, secret leaks, and unshielded context traps.

Zero runtime dependencies. Requires Node.js 18+.

> **Package name note**: The unscoped `rulesentry` name on npm belongs to an unrelated third-party package. This repository uses the scoped name `@ilhamxkyo/rulesentry` and is not currently published on npm.

> **Related project**: For full repository token profiling and multi-tool ignore synchronization, see [context-sentry](https://github.com/IlhamXkyo/context-sentry).

## Install & Run

Install from a local clone:

```bash
git clone https://github.com/IlhamXkyo/rulesentry.git
cd rulesentry
npm link
```

Or run directly:

```bash
node bin/rulesentry.js check .
```

## Quickstart

```bash
# Audit agent rules in the current workspace
rulesentry check . --json

# Generate .agentignore and .cursorignore for context traps
rulesentry init-ignore

# Analyze token footprint and projected monthly cost
rulesentry tokens --cost 2.50 --turns 100

# Consolidate discovered rule files into one Markdown file
rulesentry export --out consolidated-rules.md
```

## Commands

| Command | Description |
| :--- | :--- |
| `check [dir]` | Audit discovered rules, conflicts, leaks, dead globs, and context traps (default) |
| `list [dir]` | List discovered instruction and ignore files |
| `tokens [dir]` | Report token estimates, directive density, and cost projections |
| `init-ignore [dir]` | Generate `.agentignore` and `.cursorignore` |
| `export [dir]` | Export discovered rules into a single Markdown document |

Options: `--json`, `-q/--quiet`, `--fix-ignore`, `--cost <number>`, `--turns <number>`, `--out <file>`, `-h/--help`, `-v/--version`.

## Tests

```bash
npm test
```

## Limitations

- Conflict detection relies on regex heuristics for common categories (package managers, test runners, module systems, typing, styling) and simple EN/ID polarity phrases; nuanced contextual exceptions can trigger false positives.
- Token counts are heuristic estimates, not exact model tokenizer outputs.
- MDC frontmatter parsing handles simple `globs:` and `description:` lines rather than full YAML syntax.

## License

MIT. See [LICENSE](LICENSE).

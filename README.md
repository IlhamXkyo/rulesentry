# rulesentry

> **Zero-dependency CLI for auditing, benchmarking, and optimizing AI coding agent rules.**  
> Detects instruction contradictions, context window token bloat, dead globs, security leaks, and agent ignore blind spots across Cursor, Claude Code, GitHub Copilot, Windsurf, Cline, and Antigravity.

[![npm version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/IlhamXkyo/rulesentry)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](https://nodejs.org)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-success.svg)](https://github.com/IlhamXkyo/rulesentry)

---

## The Problem: The Hidden AI Agent Context Tax

Developers working with AI coding tools (Cursor, Claude Code, Copilot, Windsurf, Roo Code, Antigravity) configure instruction rule files (`.cursorrules`, `CLAUDE.md`, `.cursor/rules/*.mdc`, `copilot-instructions.md`).

Over time, repositories accumulate severe rule rot:
1. **Instruction Contradictions**: Rule file A demands `pnpm`, while rule file B demands `npm`. Rule A says "always use TypeScript strict mode", while another says "prefer rapid JS prototypes". Agents oscillate, get confused, or fail tasks.
2. **Context Window Inflation & Slop**: Unchecked rule files balloon to thousands of words with conversational filler ("As an AI assistant, it is critically important to..."). Every single turn injects 5,000 to 15,000 redundant tokens into the model prompt, degrading LLM attention ("Lost in the Middle") and wasting hundreds of dollars monthly.
3. **Dead Globs (Zombie Rules)**: MDC rules specify path globs (`src/legacy/**/*.php`) that match zero files in the modern workspace.
4. **Secret Leaks**: API keys, internal test credentials, and environment connection strings get accidentally pasted into rule markdown.
5. **Context Traps**: Without a strict agent ignore configuration, agent search tools read `package-lock.json` (60,000 tokens), minified bundles, SQLite databases, or build artifacts into the prompt.

**`rulesentry`** is a zero-dependency CLI and programmatic engine that audits your entire workspace in milliseconds, computes an actionable Health Score (0 to 100), and shields your token budget.

---

## 30-Second Quickstart

Run directly via `npx` in your repository root without installing anything:

```bash
# 1. Audit your repository rules
npx rulesentry

# 2. Shield your workspace against context traps (lockfiles, build artifacts)
npx rulesentry init-ignore

# 3. View detailed token consumption and monthly cost projections
npx rulesentry tokens --cost 3.00 --turns 50
```

---

## Key Features

### 1. Universal Multi-Agent Discovery
Automatically discovers and classifies instruction files across all major AI agent ecosystems:
- **Cursor**: `.cursorrules`, `.cursor/rules/*.mdc`, `.cursor/rules/*.md`
- **Claude Code**: `CLAUDE.md`, `.claude/config.json`, `.claudenoignore`
- **GitHub Copilot**: `.github/copilot-instructions.md`, `copilot-instructions.md`
- **Windsurf / Cascade**: `.windsurfrules`
- **Cline / Roo Code**: `.clinerules`, `.roomodes`
- **Antigravity / Universal**: `AGENTS.md`, `.agentrules`, `.gemini/antigravity/rules/*.md`
- **Generic**: `RULES.md`, `.aider.conf.yml`

### 2. Instruction Contradiction & Polarity Engine
Analyzes directives across all files to detect conflicting requirements:
- Package manager clashes (`npm` vs `pnpm` vs `yarn` vs `bun`).
- Testing framework clashes (`vitest` vs `jest` vs `mocha`).
- Semantic polarity opposition: flags when file A says `always use X` while file B says `never use X`.
- Cross-file duplicate rule sentences that redundantly burn prompt context.

### 3. Token Footprint & Monthly Cost Projections
- Calibrated BPE / tiktoken estimation calibrated for markdown prose and code blocks.
- **Directive Density Metric**: calculates the percentage of actionable imperative keywords versus conversational fluff.
- Identifies verbose AI boilerplate patterns (`"As an AI assistant..."`, `"It is important to remember that..."`).
- Projects monthly token expenses based on your daily turn volume.

### 4. Dead Glob & Zombie Scope Verification
Validates Cursor `.mdc` YAML frontmatter globs and in-rule file path patterns against real repository files. Flags stale rules targeting paths that no longer exist.

### 5. Credential & Secret Leak Scanner
Scans all rule files for exposed credentials before they get committed or ingested into LLM provider logs:
- OpenAI, Anthropic, Google, and AWS keys
- GitHub Personal Access Tokens (`ghp_...`, `gho_...`, `github_pat_...`)
- Private SSH / RSA keys
- Database connection URIs containing cleartext passwords

### 6. Context Trap Shielding (`init-ignore`)
Detects unshielded high-volume files (`package-lock.json`, `dist/`, `.next/`, `*.sqlite`, `*.min.js`) and generates an optimized `.agentignore` (with dual sync to `.cursorignore`).

---

## CLI Commands & Flags

```
Usage:
  rulesentry [command] [directory] [options]

Commands:
  check [dir]          Run comprehensive audit of AI agent rules (default command)
  list [dir]           List all discovered agent instruction files and categories
  tokens [dir]         Detailed token footprint, directive density, and cost analysis
  init-ignore [dir]    Generate battle-tested .agentignore & .cursorignore
  export [dir]         Consolidate all rules into a single markdown export

Options:
  --json               Output audit results formatted as JSON (ideal for CI/CD)
  --quiet, -q          Suppress cosmetic banner and non-essential output
  --fix-ignore         Automatically generate .agentignore if context traps are detected
  --cost <number>      Cost per 1M input tokens in USD (default: 3.00)
  --turns <number>     Average agent turns per day for monthly projection (default: 50)
  --out <file>         Output path for export command (default: consolidated-rules.md)
  --help, -h           Show help
  --version, -v        Show version
```

---

## Example Terminal Output

```
  ____       _        ____             _              
 |  _ \ _   _| | ___ / ___|  ___ _ __ | |_ _ __ _   _ 
 | |_) | | | | |/ _ \\___ \ / _ \ '_ \| __| '__| | | |
 |  _ <| |_| | |  __/ ___) |  __/ | | | |_| |  | |_| |
 |_| \_\\__,_|_|\___|____/ \___|_| |_|\__|_|   \__, |
                                               |___/ 
  Zero-Dependency AI Coding Agent Rule Linter & Context Shield

Target Directory: /workspace/my-project
Agent Rule Files: 2
Context Ignore Shield: Active
Rule Health Score: B (80/100) GOOD

 Discovered Agent Rule Files:
--------------------------------------------------------------------------------
  CLAUDE.md [Claude Code]
    Tokens: ~840 | Words: 320 | Directives: 11.2% | Cost/Turn: $0.00252
  .cursor/rules/api.mdc [Cursor (MDC Rules)]
    Tokens: ~1,200 | Words: 480 | Directives: 8.4% | Cost/Turn: $0.00360
--------------------------------------------------------------------------------
  Total Agent Context Overhead: ~2,040 tokens / prompt
  Est. Cost (@50 turns/day): $0.00612/turn | $9.18/month

 Rule Contradictions & Conflicts (1)
  [Conflict] Conflicting instructions in Package Manager: detected simultaneous mandates for [pnpm, npm].
    - Specifies pnpm in CLAUDE.md
    - Specifies npm in .cursor/rules/api.mdc
```

---

## Programmatic API

You can use `rulesentry` as an imported module in your Node.js scripts or build tools:

```javascript
import { auditWorkspace, generateAgentIgnore } from 'rulesentry';

const report = auditWorkspace('./my-project', {
  costPer1MTokens: 3.00,
  turnsPerDay: 50
});

console.log(`Health Score: ${report.healthScore}/100`);
console.log(`Total Tokens: ${report.tokenAnalysis.totalTokens}`);

if (report.conflicts.hasConflicts) {
  console.warn('Found conflicting agent instructions:', report.conflicts.categoryConflicts);
}

if (!report.traps.hasAgentIgnore) {
  generateAgentIgnore('./my-project');
}
```

---

## CI / CD Integration

Enforce rule hygiene and block credential leaks on Pull Requests:

```yaml
# .github/workflows/agent-rules.yml
name: AI Agent Rule Hygiene

on: [push, pull_request]

jobs:
  audit-rules:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Run rulesentry Linter
        run: npx rulesentry check . --quiet
```

Exit code is `0` if health score is acceptable and no leaks are found, or `1` if critical leaks or unshielded traps degrade hygiene.

---

## License

MIT (c) 2026 [Ilham (@IlhamXkyo)](https://github.com/IlhamXkyo).

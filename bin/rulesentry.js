#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import {
  auditWorkspace,
  generateAgentIgnore,
  discoverRules,
  aggregateTokenFootprint,
  renderAuditReport,
  printBanner
} from '../src/index.js';

const args = process.argv.slice(2);

function printHelp() {
  printBanner();
  console.log(`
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
  --help, -h           Show this help message
  --version, -v        Show version information

Examples:
  npx rulesentry
  npx rulesentry check ./my-repo --json
  npx rulesentry init-ignore
  npx rulesentry tokens --cost 2.50 --turns 100
`);
}

function getPkgVersion() {
  try {
    const pkgPath = new URL('../package.json', import.meta.url);
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
    return pkg.version;
  } catch {
    return '1.0.0';
  }
}

async function main() {
  if (args.includes('--help') || args.includes('-h')) {
    printHelp();
    process.exit(0);
  }

  if (args.includes('--version') || args.includes('-v')) {
    console.log(`rulesentry v${getPkgVersion()}`);
    process.exit(0);
  }

  const isJson = args.includes('--json');
  const isQuiet = args.includes('--quiet') || args.includes('-q');
  const fixIgnore = args.includes('--fix-ignore');

  // Parse custom cost or turns
  let costPer1MTokens = 3.00;
  let turnsPerDay = 50;

  const costIdx = args.findIndex(a => a === '--cost' || a.startsWith('--cost='));
  if (costIdx !== -1) {
    const val = args[costIdx].includes('=') ? args[costIdx].split('=')[1] : args[costIdx + 1];
    if (val && !isNaN(Number(val))) costPer1MTokens = Number(val);
  }

  const turnsIdx = args.findIndex(a => a === '--turns' || a.startsWith('--turns='));
  if (turnsIdx !== -1) {
    const val = args[turnsIdx].includes('=') ? args[turnsIdx].split('=')[1] : args[turnsIdx + 1];
    if (val && !isNaN(Number(val))) turnsPerDay = Number(val);
  }

  // Determine command and directory while skipping values belonging to value-taking flags
  let command = 'check';
  let targetDir = process.cwd();
  const valueFlags = new Set(['--cost', '--turns', '--out']);
  const nonFlagArgs = [];

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (valueFlags.has(a)) {
      i++; // Skip the flag value argument
      continue;
    }
    if (a.startsWith('-')) {
      continue;
    }
    nonFlagArgs.push(a);
  }

  if (nonFlagArgs.length > 0) {
    const first = nonFlagArgs[0].toLowerCase();
    if (['check', 'list', 'tokens', 'init-ignore', 'export'].includes(first)) {
      command = first;
      if (nonFlagArgs[1]) targetDir = path.resolve(nonFlagArgs[1]);
    } else {
      targetDir = path.resolve(nonFlagArgs[0]);
    }
  }

  if (!fs.existsSync(targetDir)) {
    console.error(`Error: Directory not found: ${targetDir}`);
    process.exit(1);
  }

  // --- Subcommand: init-ignore ---
  if (command === 'init-ignore') {
    const res = generateAgentIgnore(targetDir);
    console.log(`\x1b[32m✔ Created ${res.agentIgnorePath}\x1b[0m`);
    if (res.cursorIgnorePath) {
      console.log(`\x1b[32m✔ Synced ${res.cursorIgnorePath}\x1b[0m`);
    }
    console.log('Context traps (lockfiles, build artifacts, blobs) are now shielded from AI agents.');
    process.exit(0);
  }

  // --- Subcommand: list ---
  if (command === 'list') {
    const disc = discoverRules(targetDir);
    if (isJson) {
      console.log(JSON.stringify(disc, null, 2));
      process.exit(0);
    }
    if (!isQuiet) printBanner();
    console.log(`Found ${disc.rules.length} AI agent rule file(s) in: ${disc.rootDir}\n`);
    for (const r of disc.rules) {
      console.log(`  • \x1b[1m${r.relativePath}\x1b[0m (${r.agent}) - ${r.sizeBytes} bytes`);
    }
    if (disc.ignores.length > 0) {
      console.log(`\nIgnore Shields:`);
      for (const ig of disc.ignores) {
        console.log(`  • \x1b[32m${ig.file}\x1b[0m (${ig.type}) - ${ig.rules.length} active patterns`);
      }
    }
    process.exit(0);
  }

  // --- Subcommand: tokens ---
  if (command === 'tokens') {
    const disc = discoverRules(targetDir);
    const agg = aggregateTokenFootprint(disc.rules, costPer1MTokens, turnsPerDay);
    if (isJson) {
      console.log(JSON.stringify(agg, null, 2));
      process.exit(0);
    }
    if (!isQuiet) printBanner();
    console.log(`\x1b[1mAgent Rule Token Telemetry\x1b[0m (Pricing basis: $${costPer1MTokens}/1M input tokens)\n`);
    for (const f of agg.files) {
      console.log(`  File: \x1b[1m${f.relativePath}\x1b[0m`);
      console.log(`    Est. Tokens: ~${f.estimatedTokens.toLocaleString()}`);
      console.log(`    Words: ${f.wordCount} | Chars: ${f.charCount}`);
      console.log(`    Directive Density: ${f.directiveDensityPct}%`);
      console.log(`    Cost / Prompt: $${f.costPerTurnUSD} | Projected: $${f.costPerMonthUSD}/month`);
      console.log('');
    }
    console.log(`\x1b[1mAggregate Across All Rules:\x1b[0m`);
    console.log(`  Total Overhead: ~${agg.totalTokens.toLocaleString()} tokens per prompt turn`);
    console.log(`  Cost Per Turn:  $${agg.totalCostPerTurnUSD}`);
    console.log(`  Cost Per Month: $${agg.totalCostPerMonthUSD} (@${turnsPerDay} turns/day)\n`);
    process.exit(0);
  }

  // --- Subcommand: export ---
  if (command === 'export') {
    const disc = discoverRules(targetDir);
    const outIdx = args.findIndex(a => a === '--out' || a.startsWith('--out='));
    let outFile = 'consolidated-rules.md';
    if (outIdx !== -1) {
      outFile = args[outIdx].includes('=') ? args[outIdx].split('=')[1] : args[outIdx + 1];
    }
    const outPath = path.resolve(targetDir, outFile);

    let exportContent = `# Consolidated AI Agent Rules\n\n`;
    exportContent += `> Auto-generated by rulesentry on ${new Date().toISOString()}\n\n`;
    for (const r of disc.rules) {
      exportContent += `## Rule: ${r.relativePath} (${r.agent})\n\n`;
      exportContent += `${r.content}\n\n---\n\n`;
    }

    fs.writeFileSync(outPath, exportContent, 'utf-8');
    console.log(`\x1b[32m✔ Exported ${disc.rules.length} rule file(s) to ${outPath}\x1b[0m`);
    process.exit(0);
  }

  // --- Default Subcommand: check ---
  const report = auditWorkspace(targetDir, { costPer1MTokens, turnsPerDay });

  if (fixIgnore && report.traps.hasUnshielded) {
    generateAgentIgnore(targetDir);
    if (!isQuiet && !isJson) {
      console.log(`\x1b[32m✔ Auto-fix applied: Generated .agentignore and .cursorignore\x1b[0m\n`);
    }
  }

  if (isJson) {
    console.log(JSON.stringify(report, null, 2));
    process.exit(report.isHealthy ? 0 : 1);
  }

  if (!isQuiet) {
    printBanner();
  }

  renderAuditReport(report);

  process.exit(report.isHealthy ? 0 : 1);
}

main().catch(err => {
  console.error('\x1b[31mUnexpected rulesentry error:\x1b[0m', err.message);
  process.exit(1);
});

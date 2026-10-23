/**
 * Terminal UI & Reporting engine for rulesentry.
 * Zero-dependency ANSI formatting with clean boxes, status badges, and color tokens.
 */

const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  italic: '\x1b[3m',
  underline: '\x1b[4m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
  bgYellow: '\x1b[43m',
  bgBlue: '\x1b[44m',
  bgCyan: '\x1b[46m'
};

export function calculateHealthScore({ tokenAnalysis, conflicts, leaks, deadGlobs, traps }) {
  let score = 100;

  // Leaks are lethal: -30 per leak
  score -= (leaks.totalLeaks || 0) * 30;

  // Conflicts: -15 per direct conflict, -5 per duplicate
  score -= (conflicts.totalConflicts || 0) * 15;
  score -= (conflicts.duplicateRules?.length || 0) * 5;

  // Dead globs: -10 each
  score -= (deadGlobs.deadGlobs?.length || 0) * 10;

  // Unshielded traps: -15 each
  score -= (traps.unshieldedTraps?.length || 0) * 15;
  if (!traps.hasAgentIgnore) score -= 10;

  // Token bloat penalty: if single rule > 2,500 tokens
  if (tokenAnalysis?.totalTokens > 3000) {
    score -= Math.min(20, Math.floor((tokenAnalysis.totalTokens - 3000) / 500) * 5);
  }

  return Math.max(0, Math.min(100, score));
}

export function formatHealthBadge(score) {
  if (score >= 90) return `${ANSI.green}${ANSI.bold}A (${score}/100) EXCELLENT${ANSI.reset}`;
  if (score >= 75) return `${ANSI.cyan}${ANSI.bold}B (${score}/100) GOOD${ANSI.reset}`;
  if (score >= 60) return `${ANSI.yellow}${ANSI.bold}C (${score}/100) ATTENTION NEEDED${ANSI.reset}`;
  if (score >= 40) return `${ANSI.magenta}${ANSI.bold}D (${score}/100) DEGRADED${ANSI.reset}`;
  return `${ANSI.red}${ANSI.bold}F (${score}/100) CRITICAL HYGIENE ISSUES${ANSI.reset}`;
}

export function printBanner() {
  console.log(`
${ANSI.cyan}${ANSI.bold}  ____       _        ____             _              ${ANSI.reset}
${ANSI.cyan}${ANSI.bold} |  _ \\ _   _| | ___ / ___|  ___ _ __ | |_ _ __ _   _ ${ANSI.reset}
${ANSI.cyan}${ANSI.bold} | |_) | | | | |/ _ \\\\___ \\ / _ \\ '_ \\| __| '__| | | |${ANSI.reset}
${ANSI.cyan}${ANSI.bold} |  _ <| |_| | |  __/ ___) |  __/ | | | |_| |  | |_| |${ANSI.reset}
${ANSI.cyan}${ANSI.bold} |_| \\_\\\\__,_|_|\\___|____/ \\___|_| |_|\\__|_|   \\__, |${ANSI.reset}
${ANSI.cyan}${ANSI.bold}                                               |___/ ${ANSI.reset}
${ANSI.dim}  Zero-Dependency AI Coding Agent Rule Linter & Context Shield${ANSI.reset}
`);
}

export function renderAuditReport(report) {
  const { rootDir, rules, ignores, tokenAnalysis, conflicts, leaks, deadGlobs, traps, healthScore } = report;

  console.log(`${ANSI.bold}Target Directory:${ANSI.reset} ${ANSI.cyan}${rootDir}${ANSI.reset}`);
  console.log(`${ANSI.bold}Agent Rule Files:${ANSI.reset} ${rules.length > 0 ? rules.length : `${ANSI.yellow}0 detected${ANSI.reset}`}`);
  console.log(`${ANSI.bold}Context Ignore Shield:${ANSI.reset} ${traps.hasAgentIgnore ? `${ANSI.green}Active${ANSI.reset}` : `${ANSI.red}Missing .agentignore${ANSI.reset}`}`);
  console.log(`${ANSI.bold}Rule Health Score:${ANSI.reset} ${formatHealthBadge(healthScore)}`);
  console.log('');

  // 1. Discovered Rules Table
  if (rules.length > 0) {
    console.log(`${ANSI.bold} Discovered Agent Rule Files:${ANSI.reset}`);
    console.log(`${ANSI.dim}--------------------------------------------------------------------------------${ANSI.reset}`);
    for (const f of tokenAnalysis.files) {
      const densityColor = f.directiveDensityPct >= 7.0 ? ANSI.green : f.directiveDensityPct >= 4.0 ? ANSI.yellow : ANSI.red;
      const tokenColor = f.estimatedTokens < 1000 ? ANSI.green : f.estimatedTokens < 2500 ? ANSI.yellow : ANSI.red;

      console.log(`  ${ANSI.bold}${f.relativePath}${ANSI.reset} [${ANSI.dim}${f.agent}${ANSI.reset}]`);
      console.log(`    Tokens: ${tokenColor}~${f.estimatedTokens.toLocaleString()}${ANSI.reset} | Words: ${f.wordCount} | Directives: ${densityColor}${f.directiveDensityPct}%${ANSI.reset} | Cost/Turn: ${ANSI.dim}$${f.costPerTurnUSD}${ANSI.reset}`);

      if (f.detectedFillers.length > 0) {
        console.log(`    ${ANSI.yellow}⚠ Boilerplate Slop:${ANSI.reset} "${f.detectedFillers[0]}"`);
      }
    }
    console.log(`${ANSI.dim}--------------------------------------------------------------------------------${ANSI.reset}`);
    console.log(`  ${ANSI.bold}Total Agent Context Overhead:${ANSI.reset} ${ANSI.cyan}~${tokenAnalysis.totalTokens.toLocaleString()} tokens${ANSI.reset} / prompt`);
    console.log(`  ${ANSI.bold}Est. Cost (@50 turns/day):${ANSI.reset} $${tokenAnalysis.totalCostPerTurnUSD}/turn | ${ANSI.bold}$${tokenAnalysis.totalCostPerMonthUSD}/month${ANSI.reset}`);
    console.log('');
  }

  // 2. Security Leaks
  if (leaks.hasLeaks) {
    console.log(`${ANSI.red}${ANSI.bold} CRITICAL: Leaked Credentials in Agent Rules (${leaks.totalLeaks})${ANSI.reset}`);
    for (const leak of leaks.leaks) {
      console.log(`  ${ANSI.red}[${leak.severity}]${ANSI.reset} ${leak.secretType} at ${ANSI.bold}${leak.ruleFile}:${leak.lineNumber}${ANSI.reset}`);
      console.log(`    ${ANSI.dim}Preview: ${leak.preview}${ANSI.reset}`);
    }
    console.log('');
  }

  // 3. Instruction Conflicts
  if (conflicts.hasConflicts) {
    console.log(`${ANSI.yellow}${ANSI.bold} Rule Contradictions & Conflicts (${conflicts.totalConflicts})${ANSI.reset}`);
    for (const cat of conflicts.categoryConflicts) {
      console.log(`  ${ANSI.yellow}[Conflict]${ANSI.reset} ${cat.description}`);
      for (const occ of cat.occurrences) {
        console.log(`    - Specifies ${ANSI.bold}${occ.id}${ANSI.reset} in ${occ.file}`);
      }
    }
    for (const pol of conflicts.polarityConflicts) {
      console.log(`  ${ANSI.yellow}[Polarity]${ANSI.reset} ${pol.description}`);
      console.log(`    - Positive in ${pol.positiveFile}: "${pol.positiveLine}"`);
      console.log(`    - Negative in ${pol.negativeFile}: "${pol.negativeLine}"`);
    }
    for (const dup of conflicts.duplicateRules) {
      console.log(`  ${ANSI.dim}[Duplicate]${ANSI.reset} ${dup.description}`);
    }
    console.log('');
  }

  // 4. Dead Globs
  if (deadGlobs.hasDeadGlobs) {
    console.log(`${ANSI.magenta}${ANSI.bold} Dead / Zombie Rule Globs (${deadGlobs.deadGlobs.length})${ANSI.reset}`);
    for (const dg of deadGlobs.deadGlobs) {
      console.log(`  ${ANSI.magenta}[Dead Glob]${ANSI.reset} Pattern "${ANSI.bold}${dg.pattern}${ANSI.reset}" in ${dg.file} matches 0 workspace files.`);
    }
    console.log('');
  }

  // 5. Context Traps
  if (traps.hasUnshielded) {
    console.log(`${ANSI.yellow}${ANSI.bold} Context Traps & Agent Blind Spots${ANSI.reset}`);
    if (!traps.hasAgentIgnore) {
      console.log(`  ${ANSI.yellow}⚠ No .agentignore or .cursorignore found!${ANSI.reset} AI agents may suck entire build artifacts or lockfiles into prompts.`);
    }
    for (const un of traps.unshieldedTraps) {
      console.log(`  ${ANSI.red}[Unshielded]${ANSI.reset} ${ANSI.bold}${un.name}${ANSI.reset} (${un.type}) - Can inject ~${un.typicalTokens} into context!`);
    }
    console.log('');
  }

  // Summary Verdict
  if (healthScore >= 90) {
    console.log(`${ANSI.green}✔ All AI agent rule checks passed cleanly! No leaks, no dead globs, clean context shield.${ANSI.reset}`);
  } else {
    console.log(`${ANSI.bold}Actionable Remediation:${ANSI.reset}`);
    if (traps.hasUnshielded) {
      console.log(`  • Run ${ANSI.cyan}rulesentry init-ignore${ANSI.reset} to shield workspace against context traps.`);
    }
    if (conflicts.hasConflicts) {
      console.log(`  • Resolve conflicting directives between rule files to prevent agent oscillation.`);
    }
    if (leaks.hasLeaks) {
      console.log(`  • Immediately remove raw API keys and passwords from rule files and use environment variables.`);
    }
  }
}

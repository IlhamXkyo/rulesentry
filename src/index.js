import { discoverRules } from './discovery.js';
import { aggregateTokenFootprint, analyzeTokenFootprint, estimateTokens } from './token-analyzer.js';
import { analyzeConflicts } from './conflict-engine.js';
import { verifyRuleGlobs } from './glob-verifier.js';
import { scanLeaks } from './leak-scanner.js';
import { scanContextTraps } from './trap-scanner.js';
import { generateAgentIgnore, RECOMMENDED_AGENT_IGNORE } from './ignore-generator.js';
import { calculateHealthScore, renderAuditReport, printBanner } from './reporter.js';

/**
 * Runs a comprehensive audit of all AI coding agent rule configurations in the target workspace.
 */
export function auditWorkspace(rootDir = process.cwd(), options = {}) {
  const { costPer1MTokens = 3.00, turnsPerDay = 50 } = options;

  // 1. Discover all rules & ignore files
  const discovery = discoverRules(rootDir);

  // 2. Token & density analysis
  const tokenAnalysis = aggregateTokenFootprint(discovery.rules, costPer1MTokens, turnsPerDay);

  // 3. Instruction conflicts & duplicate analysis
  const conflicts = analyzeConflicts(discovery.rules);

  // 4. Secret & credential leak scanning
  const leaks = scanLeaks(discovery.rules);

  // 5. Dead glob verification
  const deadGlobs = verifyRuleGlobs(discovery.rules, discovery.rootDir);

  // 6. Context traps & blind spots
  const traps = scanContextTraps(discovery.rootDir, discovery.ignores);

  // 7. Overall health score
  const healthScore = calculateHealthScore({
    tokenAnalysis,
    conflicts,
    leaks,
    deadGlobs,
    traps
  });

  return {
    rootDir: discovery.rootDir,
    rules: discovery.rules,
    ignores: discovery.ignores,
    tokenAnalysis,
    conflicts,
    leaks,
    deadGlobs,
    traps,
    healthScore,
    isHealthy: healthScore >= 75 && !leaks.hasLeaks
  };
}

export {
  discoverRules,
  aggregateTokenFootprint,
  analyzeTokenFootprint,
  estimateTokens,
  analyzeConflicts,
  verifyRuleGlobs,
  scanLeaks,
  scanContextTraps,
  generateAgentIgnore,
  RECOMMENDED_AGENT_IGNORE,
  calculateHealthScore,
  renderAuditReport,
  printBanner
};

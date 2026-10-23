/**
 * Analyzes token footprint, directive density, and conversational filler in rule files.
 */

const DIRECTIVE_WORDS = new Set([
  'always', 'never', 'must', 'ensure', 'avoid', 'use', 'enforce', 'prevent',
  'require', 'required', 'prefer', 'preferred', 'prohibit', 'prohibited',
  'strictly', 'verify', 'validate', 'check', 'format', 'return', 'include',
  'exclude', 'disallow', 'forbid', 'prioritize', 'execute', 'run', 'test',
  'wajib', 'dilarang', 'gunakan', 'hindari', 'pastikan', 'selalu', 'jangan'
]);

const FILLER_PATTERNS = [
  /as an ai (assistant|agent|language model)/i,
  /it is (critically )?important to (remember|note|keep in mind) that/i,
  /please (note|be advised|make sure|keep in mind) that/i,
  /feel free to/i,
  /in order to achieve the best results/i,
  /hope this helps/i,
  /i will strive to/i,
  /you can definitely/i,
  /as a general rule of thumb/i
];

/**
 * Estimates token count based on content characteristics (prose vs code blocks vs syntax).
 */
export function estimateTokens(content) {
  if (!content || typeof content !== 'string') return 0;

  // Split code blocks and prose
  let codeBlockChars = 0;
  let proseChars = 0;

  const parts = content.split(/```[\s\S]*?```/g);
  const codeMatches = content.match(/```[\s\S]*?```/g) || [];

  for (const part of parts) {
    proseChars += part.length;
  }
  for (const block of codeMatches) {
    codeBlockChars += block.length;
  }

  // Calibration:
  // Prose in markdown: ~4.0 chars per token
  // Code / symbols / whitespace in codeblocks: ~3.2 chars per token
  const proseTokens = proseChars / 4.0;
  const codeTokens = codeBlockChars / 3.2;

  return Math.ceil(proseTokens + codeTokens);
}

/**
 * Calculates rule directive density and flags conversational fluff.
 */
export function analyzeTokenFootprint(rule, costPer1MTokens = 3.00, turnsPerDay = 50) {
  const content = rule.content || '';
  const charCount = content.length;
  const words = content.toLowerCase().match(/\b[\w'-]+\b/g) || [];
  const wordCount = words.length;

  const estimatedTokens = estimateTokens(content);

  // Count directive keywords
  let directiveCount = 0;
  for (const w of words) {
    if (DIRECTIVE_WORDS.has(w)) {
      directiveCount++;
    }
  }

  const directiveDensityPct = wordCount > 0
    ? Number(((directiveCount / wordCount) * 100).toFixed(2))
    : 0;

  // Detect conversational filler
  const detectedFillers = [];
  for (const pattern of FILLER_PATTERNS) {
    const match = content.match(pattern);
    if (match) {
      detectedFillers.push(match[0].trim());
    }
  }

  // Cost estimates
  // Cost per turn = estimatedTokens * (costPer1MTokens / 1,000,000)
  const costPerTurn = (estimatedTokens * (costPer1MTokens / 1000000));
  const costPerMonth = costPerTurn * turnsPerDay * 30;

  return {
    relativePath: rule.relativePath,
    agent: rule.agent,
    charCount,
    wordCount,
    estimatedTokens,
    directiveCount,
    directiveDensityPct,
    hasLowDensity: wordCount > 80 && directiveDensityPct < 3.5,
    detectedFillers,
    costPerTurnUSD: Number(costPerTurn.toFixed(6)),
    costPerMonthUSD: Number(costPerMonth.toFixed(2))
  };
}

/**
 * Aggregates token footprint across all discovered rules.
 */
export function aggregateTokenFootprint(rules, costPer1MTokens = 3.00, turnsPerDay = 50) {
  const fileAnalyses = rules.map(r => analyzeTokenFootprint(r, costPer1MTokens, turnsPerDay));

  const totalTokens = fileAnalyses.reduce((sum, f) => sum + f.estimatedTokens, 0);
  const totalWords = fileAnalyses.reduce((sum, f) => sum + f.wordCount, 0);
  const totalChars = fileAnalyses.reduce((sum, f) => sum + f.charCount, 0);
  const totalCostPerTurn = totalTokens * (costPer1MTokens / 1000000);
  const totalCostPerMonth = totalCostPerTurn * turnsPerDay * 30;

  return {
    files: fileAnalyses,
    totalRules: rules.length,
    totalTokens,
    totalWords,
    totalChars,
    totalCostPerTurnUSD: Number(totalCostPerTurn.toFixed(6)),
    totalCostPerMonthUSD: Number(totalCostPerMonth.toFixed(2))
  };
}

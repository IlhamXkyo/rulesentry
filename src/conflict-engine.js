/**
 * Detects cross-file and intra-file rule contradictions, conflicting requirements, and duplicate directives.
 */

const CONFLICT_DIMENSIONS = [
  {
    category: 'Package Manager',
    variants: [
      { id: 'pnpm', pattern: /\b(use|prefer|always run|wajib)\s+(pnpm)\b|\bpnpm (install|add|run|test)\b/i },
      { id: 'npm', pattern: /\b(use|prefer|always run|wajib)\s+(npm)\b|\bnpm (install|add|run|test)\b/i },
      { id: 'yarn', pattern: /\b(use|prefer|always run|wajib)\s+(yarn)\b|\byarn (add|run|test)\b/i },
      { id: 'bun', pattern: /\b(use|prefer|always run|wajib)\s+(bun)\b|\bbun (add|run|test)\b/i }
    ]
  },
  {
    category: 'Testing Framework',
    variants: [
      { id: 'vitest', pattern: /\b(use|prefer|write tests with|wajib)\s+(vitest)\b/i },
      { id: 'jest', pattern: /\b(use|prefer|write tests with|wajib)\s+(jest)\b/i },
      { id: 'mocha', pattern: /\b(use|prefer|write tests with|wajib)\s+(mocha)\b/i }
    ]
  },
  {
    category: 'Module System',
    variants: [
      { id: 'esm', pattern: /\b(always use esm|es modules|use import\/export|prefer esm)\b/i },
      { id: 'commonjs', pattern: /\b(use commonjs|prefer commonjs|use require\(\)|cjs only)\b/i }
    ]
  },
  {
    category: 'Language Typing',
    variants: [
      { id: 'strict-typescript', pattern: /\b(strict mode|strict typescript|no any|never use any|typescript only)\b/i },
      { id: 'plain-javascript', pattern: /\b(plain javascript|no typescript|vanilla js only|use javascript instead of typescript)\b/i }
    ]
  },
  {
    category: 'Styling Architecture',
    variants: [
      { id: 'tailwind', pattern: /\b(always use tailwind|tailwind css only|prefer tailwind)\b/i },
      { id: 'css-modules', pattern: /\b(use css modules|prefer css modules|no tailwind)\b/i },
      { id: 'styled-components', pattern: /\b(use styled-components|emotion|css-in-js only)\b/i }
    ]
  }
];

/**
 * Checks for direct semantic polarity: "always use X" vs "never use X"
 */
const STOPWORDS = new Set(['the', 'a', 'an', 'this', 'that', 'these', 'those', 'it', 'its', 'your', 'our', 'their', 'to', 'for', 'in', 'on', 'with', 'be', 'all', 'any']);

function findSemanticPolarityConflicts(rules) {
  const polarities = [];
  const extractedDirectives = [];

  for (const rule of rules) {
    const lines = rule.content.split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;

      const alwaysMatch = line.match(/\b(always|must|wajib|selalu)\s+(use|prefer|utilize|apply|implement|gunakan)\s+([a-zA-Z0-9_-]+)/i);
      if (alwaysMatch && !STOPWORDS.has(alwaysMatch[3].toLowerCase())) {
        extractedDirectives.push({
          target: alwaysMatch[3].toLowerCase(),
          polarity: 'positive',
          file: rule.relativePath,
          line: line
        });
      }

      const neverMatch = line.match(/\b(never|do not|don't|dilarang|jangan|avoid)\s+(use|prefer|utilize|apply|implement|gunakan)\s+([a-zA-Z0-9_-]+)/i);
      if (neverMatch && !STOPWORDS.has(neverMatch[3].toLowerCase())) {
        extractedDirectives.push({
          target: neverMatch[3].toLowerCase(),
          polarity: 'negative',
          file: rule.relativePath,
          line: line
        });
      }
    }
  }

  // Find colliding targets
  for (let i = 0; i < extractedDirectives.length; i++) {
    for (let j = i + 1; j < extractedDirectives.length; j++) {
      const a = extractedDirectives[i];
      const b = extractedDirectives[j];
      if (a.target === b.target && a.polarity !== b.polarity) {
        polarities.push({
          target: a.target,
          positiveFile: a.polarity === 'positive' ? a.file : b.file,
          positiveLine: a.polarity === 'positive' ? a.line : b.line,
          negativeFile: a.polarity === 'negative' ? a.file : b.file,
          negativeLine: a.polarity === 'negative' ? a.line : b.line,
          description: `Direct contradiction on "${a.target}": one rule demands it while another forbids it.`
        });
      }
    }
  }

  return polarities;
}

/**
 * Checks for redundant duplicate rule sentences across multiple rule files.
 */
function findCrossFileDuplicates(rules) {
  const duplicates = [];
  const seenLines = new Map();

  for (const rule of rules) {
    const lines = rule.content.split(/\r?\n/);
    for (const rawLine of lines) {
      const clean = rawLine.trim().toLowerCase();
      // Skip headers, empty lines, very short lines, bullets without meat
      if (!clean || clean.startsWith('#') || clean.length < 25) continue;
      if (clean.startsWith('```') || clean.startsWith('---')) continue;

      if (seenLines.has(clean)) {
        const prev = seenLines.get(clean);
        if (prev.file !== rule.relativePath) {
          duplicates.push({
            line: rawLine.trim(),
            fileA: prev.file,
            fileB: rule.relativePath,
            description: `Identical instruction duplicated across ${prev.file} and ${rule.relativePath}. This wastes agent context tokens.`
          });
        }
      } else {
        seenLines.set(clean, { file: rule.relativePath, line: rawLine.trim() });
      }
    }
  }

  return duplicates;
}

/**
 * Executes full conflict and contradiction analysis across all rules.
 */
export function analyzeConflicts(rules) {
  const categoryConflicts = [];

  for (const dim of CONFLICT_DIMENSIONS) {
    const matchedVariants = [];

    for (const rule of rules) {
      for (const variant of dim.variants) {
        if (variant.pattern.test(rule.content)) {
          matchedVariants.push({
            id: variant.id,
            file: rule.relativePath,
            category: dim.category
          });
        }
      }
    }

    // Check if more than one distinct variant was matched
    const uniqueIds = [...new Set(matchedVariants.map(m => m.id))];
    if (uniqueIds.length > 1) {
      categoryConflicts.push({
        category: dim.category,
        conflictingIds: uniqueIds,
        occurrences: matchedVariants,
        description: `Conflicting instructions in ${dim.category}: detected simultaneous mandates for [${uniqueIds.join(', ')}].`
      });
    }
  }

  const polarityConflicts = findSemanticPolarityConflicts(rules);
  const duplicateRules = findCrossFileDuplicates(rules);

  const totalConflicts = categoryConflicts.length + polarityConflicts.length;

  return {
    categoryConflicts,
    polarityConflicts,
    duplicateRules,
    totalConflicts,
    hasConflicts: totalConflicts > 0 || duplicateRules.length > 0
  };
}

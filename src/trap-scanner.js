import fs from 'node:fs';
import path from 'node:path';

/**
 * Common high-volume files and directories that should NEVER be ingested by AI agents.
 */
export const CONTEXT_TRAP_DEFINITIONS = [
  { pattern: 'package-lock.json', type: 'Node Lockfile', typicalTokens: '30,000 - 150,000' },
  { pattern: 'pnpm-lock.yaml', type: 'PNPM Lockfile', typicalTokens: '40,000 - 200,000' },
  { pattern: 'yarn.lock', type: 'Yarn Lockfile', typicalTokens: '30,000 - 120,000' },
  { pattern: 'Cargo.lock', type: 'Rust Cargo Lockfile', typicalTokens: '20,000 - 80,000' },
  { pattern: 'dist', type: 'Bundled Distribution Output', isDir: true },
  { pattern: 'build', type: 'Build Artifacts Directory', isDir: true },
  { pattern: '.next', type: 'Next.js Build Cache', isDir: true },
  { pattern: 'coverage', type: 'Test Coverage Reports', isDir: true },
  { pattern: '*.min.js', type: 'Minified JavaScript File' },
  { pattern: '*.min.css', type: 'Minified CSS File' },
  { pattern: '*.map', type: 'Source Map File' },
  { pattern: '*.sqlite', type: 'SQLite Database' },
  { pattern: '*.db', type: 'Database File' }
];

/**
 * Checks if a specific trap path is covered by any of the ignore rules.
 */
function isCoveredByIgnores(trapPath, ignores) {
  const normTrap = trapPath.replace(/\\/g, '/');

  for (const ig of ignores) {
    for (const line of ig.rules) {
      const cleanRule = line.replace(/^\//, '').replace(/\/$/, '').trim();
      if (!cleanRule) continue;

      if (normTrap === cleanRule || normTrap.startsWith(cleanRule + '/') || normTrap.endsWith(cleanRule)) {
        return true;
      }
      if (cleanRule.startsWith('*') && normTrap.endsWith(cleanRule.slice(1))) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Scans the repository for present files that represent context traps and verifies if they are ignored.
 */
export function scanContextTraps(rootDir, ignores) {
  const trapsFound = [];
  const unshieldedTraps = [];

  // Check top-level directories & files
  let rootEntries = [];
  try {
    rootEntries = fs.readdirSync(rootDir, { withFileTypes: true });
  } catch {
    return { trapsFound, unshieldedTraps, hasUnshielded: false };
  }

  for (const entry of rootEntries) {
    for (const def of CONTEXT_TRAP_DEFINITIONS) {
      let isMatch = false;

      if (def.isDir && entry.isDirectory() && entry.name === def.pattern) {
        isMatch = true;
      } else if (!def.isDir && entry.isFile()) {
        if (def.pattern.startsWith('*.')) {
          const ext = def.pattern.slice(1);
          if (entry.name.endsWith(ext)) isMatch = true;
        } else if (entry.name === def.pattern) {
          isMatch = true;
        }
      }

      if (isMatch) {
        const covered = isCoveredByIgnores(entry.name, ignores);
        const item = {
          name: entry.name,
          type: def.type,
          isDir: !!def.isDir,
          isIgnored: covered,
          typicalTokens: def.typicalTokens || '5,000 - 50,000'
        };

        trapsFound.push(item);
        if (!covered) {
          unshieldedTraps.push(item);
        }
      }
    }
  }

  const hasAgentIgnore = ignores.some(ig => ig.file === '.agentignore' || ig.file === '.cursorignore');

  return {
    trapsFound,
    unshieldedTraps,
    hasAgentIgnore,
    hasUnshielded: unshieldedTraps.length > 0 || !hasAgentIgnore
  };
}

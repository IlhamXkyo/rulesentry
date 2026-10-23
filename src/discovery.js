import fs from 'node:fs';
import path from 'node:path';

/**
 * Recognized AI coding agent rule patterns and target types.
 */
export const RULE_PATTERNS = [
  { glob: '.cursorrules', agent: 'Cursor (Legacy)', category: 'cursor' },
  { glob: '.cursor/rules/*.mdc', agent: 'Cursor (MDC Rules)', category: 'cursor' },
  { glob: '.cursor/rules/*.md', agent: 'Cursor (Markdown Rules)', category: 'cursor' },
  { glob: 'CLAUDE.md', agent: 'Claude Code', category: 'claude' },
  { glob: '.claude/config.json', agent: 'Claude Code Config', category: 'claude' },
  { glob: '.github/copilot-instructions.md', agent: 'GitHub Copilot Workspace', category: 'copilot' },
  { glob: 'copilot-instructions.md', agent: 'GitHub Copilot Root', category: 'copilot' },
  { glob: '.windsurfrules', agent: 'Windsurf / Cascade', category: 'windsurf' },
  { glob: '.clinerules', agent: 'Cline / Roo Code', category: 'cline' },
  { glob: '.roomodes', agent: 'Roo Code Modes', category: 'cline' },
  { glob: 'AGENTS.md', agent: 'Antigravity / Universal Agents', category: 'agents' },
  { glob: '.agentrules', agent: 'Universal Agent Rules', category: 'agents' },
  { glob: 'RULES.md', agent: 'Generic Repository Rules', category: 'generic' },
  { glob: '.aider.conf.yml', agent: 'Aider AI', category: 'aider' },
];

export const IGNORE_PATTERNS = [
  { file: '.agentignore', type: 'Universal Agent Ignore' },
  { file: '.cursorignore', type: 'Cursor Ignore' },
  { file: '.claudenoignore', type: 'Claude Code Whitelist / Ignore' },
  { file: '.gitignore', type: 'Git Ignore (Fallback Context Filter)' },
];

/**
 * Recursively find files matching target names in a specific subfolder.
 */
function scanDir(dir, baseDir, maxDepth = 4, currentDepth = 0) {
  const results = [];
  if (currentDepth > maxDepth || !fs.existsSync(dir)) return results;

  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return results;
  }

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(baseDir, fullPath).replace(/\\/g, '/');

    // Skip heavy non-rule directories
    if (entry.isDirectory()) {
      if (['node_modules', '.git', 'dist', 'build', 'out', '.next', 'target', 'vendor'].includes(entry.name)) {
        continue;
      }
      results.push(...scanDir(fullPath, baseDir, maxDepth, currentDepth + 1));
    } else if (entry.isFile()) {
      results.push({ fullPath, relPath });
    }
  }

  return results;
}

/**
 * Discovers all AI agent rule files and ignore files in the target directory.
 */
export function discoverRules(rootDir) {
  const targetDir = path.resolve(rootDir || process.cwd());
  const discoveredRules = [];
  const discoveredIgnores = [];

  if (!fs.existsSync(targetDir)) {
    throw new Error(`Target directory does not exist: ${targetDir}`);
  }

  // 1. Direct root checks
  for (const pattern of RULE_PATTERNS) {
    if (pattern.glob.includes('*')) continue;
    const filePath = path.join(targetDir, pattern.glob);
    if (fs.existsSync(filePath)) {
      try {
        const stats = fs.statSync(filePath);
        if (stats.isFile()) {
          const content = fs.readFileSync(filePath, 'utf-8');
          discoveredRules.push({
            path: filePath,
            relativePath: pattern.glob,
            agent: pattern.agent,
            category: pattern.category,
            sizeBytes: stats.size,
            mtime: stats.mtime,
            content
          });
        }
      } catch (err) {
        // Skip unreadable files
      }
    }
  }

  // 2. Check nested patterns like .cursor/rules/*.mdc or .cursor/rules/*.md
  const cursorRulesDir = path.join(targetDir, '.cursor', 'rules');
  if (fs.existsSync(cursorRulesDir)) {
    try {
      const files = fs.readdirSync(cursorRulesDir);
      for (const file of files) {
        if (file.endsWith('.mdc') || file.endsWith('.md')) {
          const fullPath = path.join(cursorRulesDir, file);
          const stats = fs.statSync(fullPath);
          if (stats.isFile()) {
            const content = fs.readFileSync(fullPath, 'utf-8');
            discoveredRules.push({
              path: fullPath,
              relativePath: `.cursor/rules/${file}`,
              agent: file.endsWith('.mdc') ? 'Cursor (MDC Rules)' : 'Cursor (Markdown Rules)',
              category: 'cursor',
              sizeBytes: stats.size,
              mtime: stats.mtime,
              content
            });
          }
        }
      }
    } catch {
      // directory read failure
    }
  }

  // 3. Scan .gemini/rules or .gemini/antigravity/rules if present
  const geminiRulesDirs = [
    path.join(targetDir, '.gemini', 'antigravity', 'rules'),
    path.join(targetDir, '.gemini', 'config', 'rules')
  ];
  for (const gDir of geminiRulesDirs) {
    if (fs.existsSync(gDir)) {
      try {
        const files = fs.readdirSync(gDir);
        for (const file of files) {
          if (file.endsWith('.md')) {
            const fullPath = path.join(gDir, file);
            const stats = fs.statSync(fullPath);
            if (stats.isFile()) {
              const content = fs.readFileSync(fullPath, 'utf-8');
              discoveredRules.push({
                path: fullPath,
                relativePath: path.relative(targetDir, fullPath).replace(/\\/g, '/'),
                agent: 'Antigravity Rule',
                category: 'agents',
                sizeBytes: stats.size,
                mtime: stats.mtime,
                content
              });
            }
          }
        }
      } catch {
        // skip
      }
    }
  }

  // 4. Ignore files discovery
  for (const ig of IGNORE_PATTERNS) {
    const igPath = path.join(targetDir, ig.file);
    if (fs.existsSync(igPath)) {
      try {
        const stats = fs.statSync(igPath);
        if (stats.isFile()) {
          const content = fs.readFileSync(igPath, 'utf-8');
          discoveredIgnores.push({
            file: ig.file,
            type: ig.type,
            path: igPath,
            sizeBytes: stats.size,
            rules: content.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'))
          });
        }
      } catch {
        // skip
      }
    }
  }

  return {
    rootDir: targetDir,
    rules: discoveredRules,
    ignores: discoveredIgnores
  };
}

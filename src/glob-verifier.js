import fs from 'node:fs';
import path from 'node:path';

/**
 * Converts a simple glob pattern (e.g. "src/components/**\/*.tsx") into a RegExp.
 */
export function globToRegex(globPattern) {
  const clean = globPattern.trim().replace(/\\/g, '/');
  // Escape regex special chars except * and ?
  let regexStr = '^';
  let i = 0;
  while (i < clean.length) {
    const c = clean[i];
    if (c === '*' && clean[i + 1] === '*') {
      if (clean[i + 2] === '/') {
        regexStr += '(?:.*/)?';
        i += 3;
      } else {
        regexStr += '.*';
        i += 2;
      }
    } else if (c === '*') {
      regexStr += '[^/]*';
      i++;
    } else if (c === '?') {
      regexStr += '[^/]';
      i++;
    } else if (['.', '+', '^', '$', '{', '}', '(', ')', '|', '[', ']', '\\'].includes(c)) {
      regexStr += '\\' + c;
      i++;
    } else {
      regexStr += c;
      i++;
    }
  }
  regexStr += '$';
  return new RegExp(regexStr, 'i');
}

/**
 * Collects all project relative file paths for glob testing.
 */
export function collectRepoFiles(rootDir, maxDepth = 5) {
  const files = [];

  function walk(currentDir, depth) {
    if (depth > maxDepth) return;
    let entries = [];
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (['node_modules', '.git', 'dist', 'build', '.next', 'out', 'target'].includes(entry.name)) {
        continue;
      }
      const full = path.join(currentDir, entry.name);
      const rel = path.relative(rootDir, full).replace(/\\/g, '/');

      if (entry.isDirectory()) {
        walk(full, depth + 1);
      } else if (entry.isFile()) {
        files.push(rel);
      }
    }
  }

  walk(rootDir, 0);
  return files;
}

/**
 * Parses MDC frontmatter from Cursor rule files (.cursor/rules/*.mdc).
 */
export function parseMdcFrontmatter(content) {
  const frontmatterMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!frontmatterMatch) return null;

  const rawYaml = frontmatterMatch[1];
  const globs = [];
  let description = '';

  const lines = rawYaml.split(/\r?\n/);
  for (const line of lines) {
    const globMatch = line.match(/^globs:\s*(.+)$/i);
    if (globMatch) {
      const rawGlobs = globMatch[1].trim();
      // Can be comma-separated or quoted or array
      const splitGlobs = rawGlobs.replace(/[\[\]"']/g, '').split(',');
      for (const g of splitGlobs) {
        if (g.trim()) globs.push(g.trim());
      }
    }
    const descMatch = line.match(/^description:\s*(.+)$/i);
    if (descMatch) {
      description = descMatch[1].trim();
    }
  }

  return { globs, description };
}

/**
 * Verifies that globs declared in agent rules match at least one file in the repository.
 */
export function verifyRuleGlobs(rules, rootDir) {
  const repoFiles = collectRepoFiles(rootDir);
  const deadGlobs = [];
  const activeGlobs = [];

  for (const rule of rules) {
    let candidateGlobs = [];

    // 1. Check MDC frontmatter
    if (rule.relativePath.endsWith('.mdc')) {
      const parsed = parseMdcFrontmatter(rule.content);
      if (parsed && parsed.globs.length > 0) {
        candidateGlobs.push(...parsed.globs);
      }
    }

    // 2. Scan content for explicit glob declarations (e.g., `Globs: src/**/*.ts`)
    const inlineMatches = rule.content.matchAll(/(?:scope|globs|target files|apply to):\s*[`"']?([a-zA-Z0-9_\-/*?.{}]+)[`"']?/gi);
    for (const m of inlineMatches) {
      if (m[1] && m[1].includes('*')) {
        candidateGlobs.push(m[1].trim());
      }
    }

    // De-duplicate
    candidateGlobs = [...new Set(candidateGlobs)];

    for (const pattern of candidateGlobs) {
      try {
        const regex = globToRegex(pattern);
        const matchCount = repoFiles.filter(f => regex.test(f)).length;

        if (matchCount === 0) {
          deadGlobs.push({
            pattern,
            file: rule.relativePath,
            reason: `Glob "${pattern}" does not match any file in the workspace. Stale/dead rule pattern.`
          });
        } else {
          activeGlobs.push({
            pattern,
            file: rule.relativePath,
            matchedFilesCount: matchCount
          });
        }
      } catch (err) {
        deadGlobs.push({
          pattern,
          file: rule.relativePath,
          reason: `Invalid glob regex syntax: "${pattern}".`
        });
      }
    }
  }

  return {
    deadGlobs,
    activeGlobs,
    hasDeadGlobs: deadGlobs.length > 0
  };
}

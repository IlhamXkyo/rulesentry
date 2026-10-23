import { describe, it } from 'node:test';
import assert from 'node:assert';
import { analyzeConflicts } from '../src/conflict-engine.js';

describe('Rule Conflict & Contradiction Engine', () => {
  it('detects package manager conflict between pnpm and npm', () => {
    const rules = [
      { relativePath: 'CLAUDE.md', content: 'Always run pnpm test and use pnpm for all packages.' },
      { relativePath: '.cursorrules', content: 'Always run npm install and use npm exclusively.' }
    ];

    const result = analyzeConflicts(rules);
    assert.strictEqual(result.hasConflicts, true);

    const pkgConflict = result.categoryConflicts.find(c => c.category === 'Package Manager');
    assert.ok(pkgConflict);
    assert.ok(pkgConflict.conflictingIds.includes('pnpm'));
    assert.ok(pkgConflict.conflictingIds.includes('npm'));
  });

  it('detects semantic polarity conflict (always use X vs never use X)', () => {
    const rules = [
      { relativePath: 'ruleA.md', content: 'Always use lodash for array manipulations.' },
      { relativePath: 'ruleB.md', content: 'Never use lodash in this repository.' }
    ];

    const result = analyzeConflicts(rules);
    assert.strictEqual(result.polarityConflicts.length, 1);
    assert.strictEqual(result.polarityConflicts[0].target, 'lodash');
  });

  it('flags identical duplicated rules across different files', () => {
    const dupSentence = 'Ensure every public API endpoint includes OpenAPI documentation.';
    const rules = [
      { relativePath: 'fileA.md', content: `${dupSentence}\nAlways write tests.` },
      { relativePath: 'fileB.md', content: `${dupSentence}\nEnforce strict types.` }
    ];

    const result = analyzeConflicts(rules);
    assert.strictEqual(result.duplicateRules.length, 1);
    assert.strictEqual(result.duplicateRules[0].line, dupSentence);
  });
});

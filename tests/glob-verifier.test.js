import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { globToRegex, parseMdcFrontmatter, verifyRuleGlobs } from '../src/glob-verifier.js';

describe('Glob Verifier Engine', () => {
  it('converts glob syntax to valid RegExp', () => {
    const rx = globToRegex('src/**/*.tsx');
    assert.ok(rx.test('src/components/Button.tsx'));
    assert.ok(rx.test('src/views/auth/Login.tsx'));
    assert.strictEqual(rx.test('src/utils/math.js'), false);
    assert.strictEqual(rx.test('public/index.html'), false);
  });

  it('parses Cursor MDC frontmatter accurately', () => {
    const mdc = `---
description: React components style guide
globs: "src/components/**/*.tsx, src/views/*.tsx"
---
# React Rules
Write clean functional components.`;

    const parsed = parseMdcFrontmatter(mdc);
    assert.ok(parsed);
    assert.strictEqual(parsed.globs.length, 2);
    assert.strictEqual(parsed.globs[0], 'src/components/**/*.tsx');
    assert.strictEqual(parsed.globs[1], 'src/views/*.tsx');
  });

  it('detects dead globs that match 0 files in workspace', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rulesentry-glob-'));

    try {
      // Create real file in workspace
      fs.mkdirSync(path.join(tempDir, 'src', 'components'), { recursive: true });
      fs.writeFileSync(path.join(tempDir, 'src', 'components', 'Header.tsx'), 'export const Header = () => null;');

      const rules = [
        {
          relativePath: '.cursor/rules/header.mdc',
          content: `---\nglobs: src/components/**/*.tsx\n---\nHeader rule.`
        },
        {
          relativePath: '.cursor/rules/ghost.mdc',
          content: `---\nglobs: nonexistent/legacy/**/*.php\n---\nGhost rule.`
        }
      ];

      const res = verifyRuleGlobs(rules, tempDir);
      assert.strictEqual(res.activeGlobs.length, 1);
      assert.strictEqual(res.deadGlobs.length, 1);
      assert.strictEqual(res.deadGlobs[0].pattern, 'nonexistent/legacy/**/*.php');
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

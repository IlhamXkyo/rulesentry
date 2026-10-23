import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { discoverRules } from '../src/discovery.js';

describe('Rule Discovery Engine', () => {
  it('discovers multiple agent rule formats and ignore files in a directory', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rulesentry-disc-'));

    try {
      // Create mock rule files
      fs.writeFileSync(path.join(tempDir, 'CLAUDE.md'), '# Claude instructions\nAlways use TypeScript.');
      fs.writeFileSync(path.join(tempDir, '.cursorrules'), '# Cursor legacy\nUse pnpm.');

      const cursorDir = path.join(tempDir, '.cursor', 'rules');
      fs.mkdirSync(cursorDir, { recursive: true });
      fs.writeFileSync(path.join(cursorDir, 'react.mdc'), '---\nglobs: src/**/*.tsx\n---\nWrite functional components.');

      fs.writeFileSync(path.join(tempDir, '.agentignore'), 'node_modules/\ndist/\n');

      const discovery = discoverRules(tempDir);

      assert.strictEqual(discovery.rules.length, 3);
      assert.strictEqual(discovery.ignores.length, 1);

      const claudeRule = discovery.rules.find(r => r.relativePath === 'CLAUDE.md');
      assert.ok(claudeRule);
      assert.strictEqual(claudeRule.agent, 'Claude Code');

      const mdcRule = discovery.rules.find(r => r.relativePath.endsWith('react.mdc'));
      assert.ok(mdcRule);
      assert.strictEqual(mdcRule.category, 'cursor');

      const ignore = discovery.ignores[0];
      assert.strictEqual(ignore.file, '.agentignore');
      assert.deepStrictEqual(ignore.rules, ['node_modules/', 'dist/']);
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('handles empty directory cleanly without throwing', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rulesentry-empty-'));
    try {
      const discovery = discoverRules(tempDir);
      assert.strictEqual(discovery.rules.length, 0);
      assert.strictEqual(discovery.ignores.length, 0);
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

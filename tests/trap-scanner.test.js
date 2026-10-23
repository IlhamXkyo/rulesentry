import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { scanContextTraps } from '../src/trap-scanner.js';
import { generateAgentIgnore } from '../src/ignore-generator.js';

describe('Context Trap & Shield Scanner', () => {
  it('detects unshielded lockfiles and build directories when .agentignore is missing', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rulesentry-trap-'));

    try {
      // Create trap files
      fs.writeFileSync(path.join(tempDir, 'package-lock.json'), '{"name":"mock"}');
      fs.mkdirSync(path.join(tempDir, 'dist'));

      const res = scanContextTraps(tempDir, []);
      assert.strictEqual(res.hasAgentIgnore, false);
      assert.strictEqual(res.unshieldedTraps.length, 2);

      const lockfileTrap = res.unshieldedTraps.find(t => t.name === 'package-lock.json');
      assert.ok(lockfileTrap);
      assert.strictEqual(lockfileTrap.isIgnored, false);
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('marks traps as shielded after running generateAgentIgnore', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rulesentry-shield-'));

    try {
      fs.writeFileSync(path.join(tempDir, 'package-lock.json'), '{"name":"mock"}');
      fs.mkdirSync(path.join(tempDir, 'dist'));

      // Generate ignore
      generateAgentIgnore(tempDir);

      const ignoreContent = fs.readFileSync(path.join(tempDir, '.agentignore'), 'utf-8');
      const ignores = [
        {
          file: '.agentignore',
          rules: ignoreContent.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'))
        }
      ];

      const res = scanContextTraps(tempDir, ignores);
      assert.strictEqual(res.hasAgentIgnore, true);
      assert.strictEqual(res.unshieldedTraps.length, 0);
      assert.strictEqual(res.trapsFound.length, 2);
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

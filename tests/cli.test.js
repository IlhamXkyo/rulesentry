import { describe, it } from 'node:test';
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';

const cliPath = path.resolve('./bin/rulesentry.js');

describe('CLI Integration Test', () => {
  it('executes --help cleanly', () => {
    const output = execFileSync('node', [cliPath, '--help'], { encoding: 'utf-8' });
    assert.ok(output.includes('Zero-Dependency AI Coding Agent Rule Linter'));
    assert.ok(output.includes('Usage:'));
  });

  it('executes --version cleanly', () => {
    const output = execFileSync('node', [cliPath, '--version'], { encoding: 'utf-8' });
    assert.ok(output.includes('rulesentry v1.0.0'));
  });

  it('runs check command with --json on empty workspace', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rulesentry-cli-'));
    try {
      const output = execFileSync('node', [cliPath, 'check', tempDir, '--json'], { encoding: 'utf-8' });
      const parsed = JSON.parse(output);
      assert.strictEqual(parsed.rules.length, 0);
      assert.ok(typeof parsed.healthScore === 'number');
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('runs init-ignore subcommand to generate shielding files', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rulesentry-cli-ig-'));
    try {
      const output = execFileSync('node', [cliPath, 'init-ignore', tempDir], { encoding: 'utf-8' });
      assert.ok(output.includes('Created'));
      assert.ok(fs.existsSync(path.join(tempDir, '.agentignore')));
      assert.ok(fs.existsSync(path.join(tempDir, '.cursorignore')));
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('parses tokens --cost and --turns without treating values as directory paths', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rulesentry-cli-tok-'));
    try {
      const output = execFileSync('node', [cliPath, 'tokens', tempDir, '--cost', '2.50', '--turns', '100'], { encoding: 'utf-8' });
      assert.ok(output.includes('2.5'));
      assert.ok(output.includes('100 turns/day'));
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});

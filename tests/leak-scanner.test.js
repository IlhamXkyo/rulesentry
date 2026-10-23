import { describe, it } from 'node:test';
import assert from 'node:assert';
import { scanLeaks, maskSecret } from '../src/leak-scanner.js';

describe('Secret Leak Scanner', () => {
  it('masks sensitive tokens properly', () => {
    assert.strictEqual(maskSecret('abcdef123456'), 'abc...456');
    assert.strictEqual(maskSecret('abc'), '******');
  });

  it('detects OpenAI and GitHub tokens leaked in agent rules', () => {
    const rules = [
      {
        relativePath: 'CLAUDE.md',
        content: '# Deployment\nUse OPENAI_API_KEY=sk-proj-abcde1234567890fghijklmnop to authenticate.'
      },
      {
        relativePath: '.cursorrules',
        content: '# Git helper\ngho_123456789012345678901234567890123456'
      }
    ];

    const res = scanLeaks(rules);
    assert.strictEqual(res.hasLeaks, true);
    assert.strictEqual(res.totalLeaks, 2);

    const openaiLeak = res.leaks.find(l => l.secretType === 'OpenAI Secret Key');
    assert.ok(openaiLeak);
    assert.strictEqual(openaiLeak.ruleFile, 'CLAUDE.md');

    const ghLeak = res.leaks.find(l => l.secretType === 'GitHub Personal Token');
    assert.ok(ghLeak);
    assert.strictEqual(ghLeak.ruleFile, '.cursorrules');
  });

  it('ignores standard placeholders and examples', () => {
    const rules = [
      {
        relativePath: 'RULES.md',
        content: 'Configure sk-proj-YOUR_API_KEY_HERE before running the agent.'
      }
    ];

    const res = scanLeaks(rules);
    assert.strictEqual(res.hasLeaks, false);
  });
});

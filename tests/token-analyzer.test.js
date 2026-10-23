import { describe, it } from 'node:test';
import assert from 'node:assert';
import { estimateTokens, analyzeTokenFootprint, aggregateTokenFootprint } from '../src/token-analyzer.js';

describe('Token Footprint & Density Analyzer', () => {
  it('estimates tokens accurately for prose and code blocks', () => {
    const simpleProse = 'Always use TypeScript in strict mode. Ensure tests pass before committing.';
    const tokens = estimateTokens(simpleProse);
    assert.ok(tokens > 10 && tokens < 30);

    const withCode = `Here is a rule:
\`\`\`typescript
export function add(a: number, b: number): number {
  return a + b;
}
\`\`\``;
    const codeTokens = estimateTokens(withCode);
    assert.ok(codeTokens > tokens);
  });

  it('measures directive density and identifies conversational slop', () => {
    const slopRule = {
      relativePath: 'CLAUDE.md',
      agent: 'Claude Code',
      content: 'As an AI assistant, it is critically important to remember that you should always strive to be helpful and feel free to answer nicely.'
    };

    const analysis = analyzeTokenFootprint(slopRule);
    assert.ok(analysis.detectedFillers.length > 0);
    assert.strictEqual(analysis.detectedFillers[0].toLowerCase(), 'as an ai assistant');

    const crispRule = {
      relativePath: 'AGENTS.md',
      agent: 'Antigravity Rule',
      content: 'Always enforce TypeScript strict mode. Never use any. Ensure all inputs are validated.'
    };

    const crispAnalysis = analyzeTokenFootprint(crispRule);
    assert.ok(crispAnalysis.directiveDensityPct > 15);
    assert.strictEqual(crispAnalysis.detectedFillers.length, 0);
  });

  it('calculates aggregate token overhead and dollar projections', () => {
    const rules = [
      { relativePath: 'file1.md', agent: 'Agent A', content: 'Always run pnpm test.' },
      { relativePath: 'file2.md', agent: 'Agent B', content: 'Enforce code coverage above 90 percent.' }
    ];

    const agg = aggregateTokenFootprint(rules, 3.00, 50);
    assert.strictEqual(agg.totalRules, 2);
    assert.ok(agg.totalTokens > 0);
    assert.ok(agg.totalCostPerTurnUSD > 0);
    assert.ok(agg.totalCostPerMonthUSD >= 0);
  });
});

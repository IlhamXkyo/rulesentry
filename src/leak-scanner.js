/**
 * Scans AI coding agent rule files for hardcoded secrets, leaked tokens, and credentials.
 */

const SECRET_PATTERNS = [
  {
    name: 'OpenAI Secret Key',
    severity: 'CRITICAL',
    pattern: /\bsk-(?:proj-)?[a-zA-Z0-9_\-]{20,}\b/
  },
  {
    name: 'Anthropic API Key',
    severity: 'CRITICAL',
    pattern: /\bsk-ant-[a-zA-Z0-9_\-]{20,}\b/
  },
  {
    name: 'GitHub Personal Token',
    severity: 'CRITICAL',
    pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[a-zA-Z0-9]{36}\b|\bgithub_pat_[a-zA-Z0-9_]{50,}\b/
  },
  {
    name: 'AWS Access Key ID',
    severity: 'HIGH',
    pattern: /\bAKIA[0-9A-Z]{16}\b/
  },
  {
    name: 'Google API Key',
    severity: 'HIGH',
    pattern: /\bAIza[0-9A-Za-z_\-]{35}\b/
  },
  {
    name: 'RSA/SSH Private Key',
    severity: 'CRITICAL',
    pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/
  },
  {
    name: 'Database Connection URI with Password',
    severity: 'CRITICAL',
    pattern: /\b(?:postgres(?:ql)?|mongodb(?:\+srv)?|mysql):\/\/[^:\s\/]+:([^@\s\/]{4,})@[^:\s\/]+/
  },
  {
    name: 'Pasted Secret Environment Variable',
    severity: 'HIGH',
    pattern: /^[A-Z0-9_]*(?:SECRET|PASSWORD|TOKEN|API_KEY|PRIVATE_KEY)\s*=\s*['"]?([a-zA-Z0-9_!@#$%^&*()\-+=]{8,})['"]?/m
  }
];

/**
 * Mask secret string for safe display in reports.
 */
export function maskSecret(val) {
  if (!val || val.length <= 6) return '******';
  return val.slice(0, 3) + '...' + val.slice(-3);
}

/**
 * Scans rule files for credential leakage.
 */
export function scanLeaks(rules) {
  const leaks = [];

  for (const rule of rules) {
    const lines = rule.content.split(/\r?\n/);

    for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
      const line = lines[lineIdx];

      for (const sp of SECRET_PATTERNS) {
        const match = line.match(sp.pattern);
        if (match) {
          const rawMatch = match[0];
          // Filter out obvious placeholders or doc examples
          if (
            rawMatch.includes('YOUR_API_KEY') ||
            rawMatch.includes('your-secret') ||
            rawMatch.includes('EXAMPLE') ||
            rawMatch.includes('fake_token') ||
            rawMatch.includes('xxx')
          ) {
            continue;
          }

          leaks.push({
            ruleFile: rule.relativePath,
            lineNumber: lineIdx + 1,
            secretType: sp.name,
            severity: sp.severity,
            preview: maskSecret(rawMatch),
            lineExcerpt: line.replace(rawMatch, maskSecret(rawMatch)).trim()
          });
        }
      }
    }
  }

  return {
    leaks,
    totalLeaks: leaks.length,
    hasLeaks: leaks.length > 0
  };
}

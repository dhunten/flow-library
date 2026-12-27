// Usage: npm run validate
import { appendFileSync } from 'node:fs';
import { oneLine } from '../lib/paths.ts';
import { validateLibrary } from '../lib/validate.ts';

const problems = validateLibrary(process.cwd());

// Problems quote contributor text, so keep each on one line and escape the
// characters that have meaning in GitHub workflow commands.
const escapeData = (text: string) => oneLine(text).replaceAll('%', '%25');
const escapeProperty = (text: string) => escapeData(text).replaceAll(':', '%3A').replaceAll(',', '%2C');

for (const { file, message } of problems) {
  if (process.env.GITHUB_ACTIONS) {
    console.log(`::error file=${escapeProperty(file)}::${escapeData(`${file}: ${message}`)}`);
  } else {
    console.error(`${oneLine(file)}\n  ${oneLine(message)}`);
  }
}

const count = `${problems.length} problem${problems.length === 1 ? '' : 's'}`;
const summary = process.env.GITHUB_STEP_SUMMARY;
if (summary && problems.length > 0) {
  const lines = problems.map((p) => `${oneLine(p.file)}\n    ${oneLine(p.message)}`.replaceAll('`', "'"));
  appendFileSync(
    summary,
    `## Content check failed: ${count}\n\n\`\`\`text\n${lines.join('\n')}\n\`\`\`\n\nRun \`npm run validate\` to see the same list locally. The rules are in CONTRIBUTING.md.\n`,
  );
}

if (problems.length > 0) {
  console.error(`\nFound ${count}. The rules are in CONTRIBUTING.md.`);
  process.exitCode = 1;
} else {
  console.log('All apps and flows are valid.');
}

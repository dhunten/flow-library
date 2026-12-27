// Usage: npm run check-size
// Warns, without failing, when dist/ gets close to the 1 GB limit of GitHub Pages.
import { appendFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const MB = 1024 * 1024;
const WARN_MB = Number(process.env.WARN_MB ?? 800);

const bytes = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .reduce((total, entry) => total + statSync(join(entry.parentPath, entry.name)).size, 0);
const size = `${(bytes / MB).toFixed(1)} MB`;

let summary = `Built site: ${size}\n`;
if (bytes > WARN_MB * MB) {
  const text = `The built site is ${size}, over the ${WARN_MB} MB warning level. GitHub Pages stops at 1 GB.`;
  console.log(process.env.GITHUB_ACTIONS ? `::warning title=Site size::${text}` : `Warning: ${text}`);
  summary = `> [!WARNING]\n> ${text}\n`;
}
console.log(`Built site: ${size}`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);

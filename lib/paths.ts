// Naming rules, limits and text helpers. Imports nothing, because it also runs
// in the browser and in the privileged "publish" job, which installs no packages.
export const MAX_IMAGE_BYTES = 200 * 1024;
export const MAX_SCREENS = 99;

const SLUG = '[a-z0-9]+(?:-[a-z0-9]+)*';
export const SLUG_RE = new RegExp(`^${SLUG}$`);
export const FLOW_DIR_RE = new RegExp(`^(${SLUG})-(ios|android|web)-(\\d{4}-(?:0[1-9]|1[0-2]))$`);
export const SCREEN_FILE_RE = new RegExp(`^(0[1-9]|[1-9]\\d)-${SLUG}\\.webp$`);

/** Turn free text into a folder-safe name. Returns '' when nothing usable is left. */
export function slugify(text: string, maxLength = 60): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, maxLength + 1)
    .replace(/^-+/, '')
    .slice(0, maxLength)
    .replace(/-+$/, '');
}

/** Make untrusted text safe to print on one log line. */
export function oneLine(text: string, maxLength = 300): string {
  const clean = text.replace(/[\p{Cc}\u2028\u2029\u202a-\u202e\u2066-\u2069]+/gu, ' ');
  return clean.length > maxLength ? `${clean.slice(0, maxLength)}...` : clean;
}

/** Fold case, accents and hyphens so searches match loosely. */
export function normalizeText(text: string): string {
  return text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replaceAll('-', ' ').toLowerCase();
}

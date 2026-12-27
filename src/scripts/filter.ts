import type { IndexEntry } from '../../lib/index-builder.ts';
import { normalizeText } from '../../lib/paths.ts';

/** Cards shown at first, and added by each "Show more". */
export const PAGE_SIZE = 24;

export interface Filters {
  q: string;
  category: string;
  platform: string;
  type: string;
}

/** Every word of the query has to appear somewhere in the entry. Empty filters match all. */
export function filterEntries(entries: IndexEntry[], filters: Filters): IndexEntry[] {
  const words = normalizeText(filters.q).split(/\s+/).filter(Boolean);
  return entries.filter(
    (entry) =>
      (!filters.category || entry.category === filters.category) &&
      (!filters.platform || entry.platform === filters.platform) &&
      (!filters.type || entry.flowType === filters.type) &&
      words.every((word) => entry.text.includes(word)),
  );
}

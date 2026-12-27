import type { IndexEntry } from '../../lib/index-builder.ts';

/** Flows shown at first, and added by each "Show more". */
export const PAGE_SIZE = 12;

export interface Filters {
  category: string;
  platform: string;
  type: string;
}

/** Empty filters match everything. */
export function filterEntries(entries: IndexEntry[], filters: Filters): IndexEntry[] {
  return entries.filter(
    (entry) =>
      (!filters.category || entry.category === filters.category) &&
      (!filters.platform || entry.platform === filters.platform) &&
      (!filters.type || entry.flowType === filters.type),
  );
}

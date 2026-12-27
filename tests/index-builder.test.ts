import { describe, expect, it } from 'vitest';
import { buildIndex, loadLibrary } from '../lib/index-builder.ts';
import { filterEntries } from '../src/scripts/filter.ts';
import { FLOW, library, validApp, validFlow, webp } from './helpers.ts';

const SCREEN = [{ file: '01-cart.webp', caption: 'Café cart', alt: 'Cart' }];

const twoApps = async () =>
  library({
    'apps/shop/app.json': { ...validApp(), name: 'A Shop', slug: 'shop', category: 'shopping' },
    'apps/shop/pay-web-2026-03/flow.json': { ...validFlow(), title: 'Pay', flowType: 'checkout', platform: 'web', capturedAt: '2026-03-01', tags: ['dark-mode'], screens: SCREEN },
    'apps/shop/pay-web-2026-03/01-cart.webp': await webp(160, 90),
    'apps/shop/pay-web-2025-12/flow.json': { ...validFlow(), title: 'Pay (old)', flowType: 'checkout', platform: 'web', capturedAt: '2025-12-31', screens: SCREEN },
    'apps/shop/pay-web-2025-12/01-cart.webp': await webp(),
  });

describe('index builder', () => {
  it('sorts apps by name and flows newest first', async () => {
    const apps = loadLibrary(await twoApps());
    expect(apps.map((app) => app.name)).toEqual(['A Shop', 'My App']);
    expect(apps[0]!.flows.map((flow) => flow.id)).toEqual(['pay-web-2026-03', 'pay-web-2025-12']);
    expect(buildIndex(apps).map((entry) => entry.title)).toEqual(['Pay', 'Sign up', 'Pay (old)']);
  });

  it('builds complete entries with paths relative to the base path', async () => {
    expect(buildIndex(loadLibrary(await twoApps()))[0]).toEqual({
      url: 'apps/shop/pay-web-2026-03/',
      title: 'Pay',
      app: 'A Shop',
      category: 'shopping',
      flowType: 'checkout',
      platform: 'web',
      capturedAt: '2026-03-01',
      screenCount: 1,
      cover: 'media/shop/pay-web-2026-03/01-cart.webp',
      coverWidth: 160,
      coverHeight: 90,
      text: 'a shop pay shopping checkout web dark mode cafe cart',
    });
  });

  it('refuses an invalid library', async () => {
    const root = await library({ [`${FLOW}/02-email.webp`]: undefined });
    expect(() => loadLibrary(root)).toThrow('02-email.webp: listed in flow.json');
  });

  it('can be searched and filtered', async () => {
    const entries = buildIndex(loadLibrary(await twoApps()));
    const titles = (filters: object) =>
      filterEntries(entries, { q: '', category: '', platform: '', type: '', ...filters }).map((entry) => entry.title);
    expect(titles({})).toHaveLength(3);
    expect(titles({ q: '  CAFÉ shop ' })).toEqual(['Pay', 'Pay (old)']);
    expect(titles({ q: 'dark-mode' })).toEqual(['Pay']);
    expect(titles({ platform: 'ios' })).toEqual(['Sign up']);
    expect(titles({ category: 'shopping', type: 'sign-up' })).toEqual([]);
  });
});

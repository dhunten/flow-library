import type { IndexEntry } from '../../lib/index-builder.ts';
import { label, monthLabel, screenCountLabel } from '../../lib/labels.ts';
import { filterEntries, PAGE_SIZE } from './filter.ts';

const form = document.querySelector<HTMLFormElement>('#search')!;
const results = document.querySelector<HTMLUListElement>('#results')!;
const count = document.querySelector<HTMLElement>('#count')!;
const more = document.querySelector<HTMLButtonElement>('#more')!;
const template = document.querySelector<HTMLTemplateElement>('#card')!;
const controls = ['q', 'category', 'platform', 'type'] as const;
const control = (name: string) => form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement;

let entries: IndexEntry[] = [];
let shown = PAGE_SIZE;

// Contributor text only ever goes in through textContent and attributes.
function card(entry: IndexEntry): Node {
  const node = template.content.cloneNode(true) as DocumentFragment;
  const part = <T extends Element>(name: string) => node.querySelector<T>(`[data-part="${name}"]`)!;
  const base = form.dataset['base']!;
  const cover = part<HTMLImageElement>('cover');
  cover.width = entry.coverWidth;
  cover.height = entry.coverHeight;
  cover.src = base + entry.cover;
  part('app').textContent = entry.app;
  const link = part<HTMLAnchorElement>('link');
  link.href = base + entry.url;
  link.textContent = entry.title;
  part('meta').textContent = [label(entry.platform), screenCountLabel(entry.screenCount), monthLabel(entry.capturedAt)].join(', ');
  return node;
}

function render(): void {
  const [q, category, platform, type] = controls.map((name) => control(name).value.trim()) as [string, string, string, string];
  const found = filterEntries(entries, { q, category, platform, type });
  results.replaceChildren(...found.slice(0, shown).map(card));
  more.hidden = found.length <= shown;
  count.textContent = found.length === 0 ? 'No flows match. Try fewer words or clear a filter.' : `${found.length} flow${found.length === 1 ? '' : 's'}`;
}

function update(): void {
  shown = PAGE_SIZE;
  const params = new URLSearchParams();
  for (const name of controls) if (control(name).value.trim()) params.set(name, control(name).value.trim());
  history.replaceState(null, '', params.size > 0 ? `?${params}` : location.pathname);
  render();
}

async function start(): Promise<void> {
  const response = await fetch(form.dataset['index']!);
  if (!response.ok) throw new Error(`Search index: ${response.status}`);
  entries = await response.json();

  const params = new URLSearchParams(location.search);
  for (const name of controls) if (params.has(name)) control(name).value = params.get(name)!;
  // A select ends up blank when the address names an option that does not exist.
  for (const select of form.querySelectorAll('select')) if (select.selectedIndex < 0) select.value = '';

  form.addEventListener('input', update);
  form.addEventListener('submit', (event) => event.preventDefault());
  more.addEventListener('click', () => {
    const first = shown;
    shown += PAGE_SIZE;
    render();
    results.children[first]?.querySelector('a')?.focus();
  });
  render();
}

start().catch(() => {
  count.textContent = 'Search could not be loaded. Reload the page to try again.';
});

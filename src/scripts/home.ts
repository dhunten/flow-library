import type { IndexEntry } from '../../lib/index-builder.ts';
import { label, monthLabel, screenCountLabel } from '../../lib/labels.ts';
import { filterEntries, PAGE_SIZE } from './filter.ts';

const form = document.querySelector<HTMLFormElement>('#filters')!;
const results = document.querySelector<HTMLUListElement>('#results')!;
const status = document.querySelector<HTMLElement>('#status')!;
const more = document.querySelector<HTMLButtonElement>('#more')!;
const template = document.querySelector<HTMLTemplateElement>('#row')!;
const controls = ['category', 'platform', 'type'] as const;
const control = (name: string) => form.elements.namedItem(name) as HTMLSelectElement;
const base = form.dataset['base']!;

let entries: IndexEntry[] = [];
let shown = PAGE_SIZE;

// Contributor text only ever goes in through textContent and attributes.
function row(entry: IndexEntry): Node {
  const node = template.content.cloneNode(true) as DocumentFragment;
  const part = <T extends Element>(name: string) => node.querySelector<T>(`[data-part="${name}"]`)!;

  const strip = part('strip');
  strip.classList.toggle('wide', entry.platform === 'web');
  const blank = part('screen');
  strip.replaceChildren(
    strip.firstElementChild!,
    ...entry.screens.map((screen, i) => {
      const item = blank.cloneNode(true) as Element;
      item.querySelector('a')!.href = `${base}${entry.url}#screen-${i + 1}`;
      const image = item.querySelector('img')!;
      image.width = screen.width;
      image.height = screen.height;
      image.alt = screen.alt;
      image.src = base + screen.src;
      return item;
    }),
  );

  part('app').textContent = entry.app;
  const link = part<HTMLAnchorElement>('link');
  link.href = base + entry.url;
  link.textContent = entry.title;
  part('meta').textContent = [label(entry.platform), screenCountLabel(entry.screens.length), monthLabel(entry.capturedAt)].join(', ');
  return node;
}

function setStatus(text: string, visible: boolean): void {
  status.textContent = text;
  status.classList.toggle('visually-hidden', !visible);
}

function render(): void {
  const [category, platform, type] = controls.map((name) => control(name).value) as [string, string, string];
  const found = filterEntries(entries, { category, platform, type });
  results.replaceChildren(...found.slice(0, shown).map(row));
  more.hidden = found.length <= shown;
  if (found.length === 0) setStatus('No flows match. Try clearing a filter.', true);
  else setStatus(`${found.length} flow${found.length === 1 ? '' : 's'}`, false);
}

function update(): void {
  shown = PAGE_SIZE;
  const params = new URLSearchParams();
  for (const name of controls) if (control(name).value) params.set(name, control(name).value);
  history.replaceState(null, '', params.size > 0 ? `?${params}` : location.pathname);
  render();
}

async function start(): Promise<void> {
  const response = await fetch(form.dataset['index']!);
  if (!response.ok) throw new Error(`Flow index: ${response.status}`);
  entries = await response.json();

  const params = new URLSearchParams(location.search);
  for (const name of controls) {
    if (params.has(name)) control(name).value = params.get(name)!;
    // A select ends up blank when the address names an option that does not exist.
    if (control(name).selectedIndex < 0) control(name).value = '';
  }

  form.addEventListener('change', update);
  form.addEventListener('submit', (event) => event.preventDefault());
  more.addEventListener('click', () => {
    const first = shown;
    shown += PAGE_SIZE;
    render();
    results.children[first]?.querySelector('a')?.focus();
  });
  render();
}

start().catch(() => setStatus('Filters could not be loaded. Reload the page to try again.', true));

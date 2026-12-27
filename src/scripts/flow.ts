import { zipSync } from 'fflate';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const screens = [...document.querySelectorAll<HTMLLIElement>('.screens > li')].map((item) => ({
  link: item.querySelector('a')!,
  alt: item.querySelector('img')!.alt,
  caption: item.querySelector('[data-part="caption"]')!.textContent!,
}));

// Viewer

const viewer = byId<HTMLDialogElement>('viewer');
const image = byId<HTMLImageElement>('viewer-image');
const previous = byId<HTMLButtonElement>('viewer-previous');
const next = byId<HTMLButtonElement>('viewer-next');
let current = 0;

function show(index: number): void {
  const screen = screens[index];
  if (!screen) return;
  current = index;
  image.src = screen.link.href;
  image.alt = screen.alt;
  byId<HTMLAnchorElement>('viewer-original').href = screen.link.href;
  byId('viewer-count').textContent = `${index + 1} of ${screens.length}`;
  byId('viewer-caption').textContent = screen.caption;
  // aria-disabled instead of disabled, so the button keeps keyboard focus.
  previous.setAttribute('aria-disabled', String(index === 0));
  next.setAttribute('aria-disabled', String(index === screens.length - 1));
  history.replaceState(null, '', `#screen-${index + 1}`);
  if (!viewer.open) viewer.showModal();
}

function openFromHash(): void {
  const match = /^#screen-(\d+)$/.exec(location.hash);
  if (match) show(Number(match[1]) - 1);
}

screens.forEach(({ link }, i) => {
  link.addEventListener('click', (event) => {
    // Leave "open in new tab" and similar to the browser.
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show(i);
  });
});
previous.addEventListener('click', () => show(current - 1));
next.addEventListener('click', () => show(current + 1));
byId('viewer-close').addEventListener('click', () => viewer.close());
viewer.addEventListener('close', () => {
  history.replaceState(null, '', location.pathname + location.search);
  screens[current]!.link.focus();
});
// On the document, because a deep link can leave focus outside the dialog.
document.addEventListener('keydown', (event) => {
  if (!viewer.open || event.ctrlKey || event.metaKey || event.altKey) return;
  const target = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: screens.length - 1 }[event.key];
  if (target === undefined) return;
  event.preventDefault();
  show(target);
});
window.addEventListener('hashchange', openFromHash);
openFromHash();

// Actions

const status = byId('status');
const download = byId<HTMLButtonElement>('download');
byId('actions').hidden = false;

byId('copy').addEventListener('click', async () => {
  const url = location.origin + location.pathname;
  try {
    await navigator.clipboard.writeText(url);
    status.textContent = 'Link copied.';
  } catch {
    status.textContent = `Copy this link: ${url}`;
  }
});

// The zip is made in the browser, because storing one per flow would double
// the size of the site.
download.addEventListener('click', async () => {
  if (download.getAttribute('aria-disabled') === 'true') return;
  download.setAttribute('aria-disabled', 'true');
  status.textContent = 'Preparing the zip...';
  try {
    const files = await Promise.all(
      screens.map(async ({ link }) => {
        const response = await fetch(link.href);
        if (!response.ok) throw new Error(`${link.href}: ${response.status}`);
        return [link.pathname.split('/').pop()!, new Uint8Array(await response.arrayBuffer())] as const;
      }),
    );
    // Level 0: WebP does not compress any further.
    const url = URL.createObjectURL(new Blob([zipSync(Object.fromEntries(files), { level: 0 })], { type: 'application/zip' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${download.dataset['name']}.zip`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    status.textContent = 'Zip downloaded.';
  } catch {
    status.textContent = 'The download failed. Check your connection and try again.';
  } finally {
    download.removeAttribute('aria-disabled');
  }
});

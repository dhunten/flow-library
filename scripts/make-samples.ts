// Usage: npm run make-samples
// Recreates the two sample apps. Both apps are fictional and every image is a
// generated placeholder.
import { rmSync } from 'node:fs';
import sharp from 'sharp';
import { createFlow, writeFiles } from '../lib/create-flow.ts';
import type { Platform } from '../lib/types.ts';

type Part = ['title' | 'text' | 'field' | 'button' | 'row' | 'image' | 'badge', string?];
interface SampleScreen { caption: string; alt: string; parts: Part[] }
interface SampleFlow {
  title: string; flowType: string; platform: Platform; appVersion?: string; capturedAt: string; tags: string[]; screens: SampleScreen[];
}
interface SampleApp { name: string; category: string; website: string; color: string; tint: string; glyph: string; flows: SampleFlow[] }

const samples: SampleApp[] = [
  {
    name: 'Sample Sprout',
    category: 'lifestyle',
    website: 'https://example.com/sprout',
    color: '#1f6f4a',
    tint: '#d9ecdf',
    glyph: 'M128 196V118M128 150c-48 0-54-38-54-54c38 0 54 20 54 54c0-48 28-68 60-68c0 44-24 68-60 68',
    flows: [
      {
        title: 'Sign up with email',
        flowType: 'sign-up',
        platform: 'ios',
        appVersion: '3.2.0',
        capturedAt: '2026-10-14',
        tags: ['email', 'verification-code'],
        screens: [
          { caption: 'Welcome', alt: 'Welcome screen with an illustration, the line "Keep every plant alive" and a Create account button.', parts: [['image'], ['title', 'Keep every plant alive'], ['text', 'Reminders for watering, light and feeding.'], ['button', 'Create account']] },
          { caption: 'Enter email', alt: 'Form with one email field and a Continue button.', parts: [['title', 'What is your email?'], ['text', 'We will send you a code.'], ['field', 'jo@example.com'], ['button', 'Continue']] },
          { caption: 'Enter the code', alt: 'Form asking for a six-digit code, with a Resend option under the field.', parts: [['title', 'Check your inbox'], ['text', 'Enter the 6-digit code.'], ['field', '1 2 3 4 5 6'], ['button', 'Confirm'], ['text', 'Resend code']] },
          { caption: 'Account ready', alt: 'Confirmation screen with a check mark and an Add your first plant button.', parts: [['badge', 'check'], ['title', 'You are all set'], ['text', 'Now add your first plant.'], ['button', 'Add a plant']] },
        ],
      },
      {
        title: 'Search for a plant',
        flowType: 'search',
        platform: 'android',
        appVersion: '3.1.4',
        capturedAt: '2026-08-02',
        tags: ['empty-state', 'suggestions'],
        screens: [
          { caption: 'Search with suggestions', alt: 'Search field above a list of three suggested plants.', parts: [['title', 'Search'], ['field', 'Search plants'], ['row', 'Monstera'], ['row', 'Snake plant'], ['row', 'Basil']] },
          { caption: 'No results', alt: 'Search for "zzz" with a question mark, a message that nothing was found, and a Clear search button.', parts: [['title', 'Search'], ['field', 'zzz'], ['badge'], ['text', 'Nothing found for "zzz".'], ['button', 'Clear search']] },
          { caption: 'Plant details', alt: 'Plant page for Basil with a picture, care notes and an Add to my plants button.', parts: [['image'], ['title', 'Basil'], ['row', 'Water every 2 days'], ['row', 'Full sun'], ['button', 'Add to my plants']] },
        ],
      },
    ],
  },
  {
    name: 'Sample Parcel',
    category: 'shopping',
    website: 'https://example.com/parcel',
    color: '#5a3fb0',
    tint: '#e4def6',
    glyph: 'M64 96l64-32l64 32v68l-64 32l-64-32zM64 96l64 32l64-32M128 128v68',
    flows: [
      {
        title: 'Guest checkout',
        flowType: 'checkout',
        platform: 'android',
        appVersion: '1.9',
        capturedAt: '2026-11-20',
        tags: ['guest', 'payment'],
        screens: [
          { caption: 'Cart', alt: 'Cart screen listing two items with a Check out as guest button.', parts: [['title', 'Your cart'], ['row', 'Notebook, 12.00'], ['row', 'Pen set, 8.00'], ['button', 'Check out as guest']] },
          { caption: 'Delivery address', alt: 'Address form with name and street fields and a Continue button.', parts: [['title', 'Where should it go?'], ['field', 'Jo Sample'], ['field', '1 Example Street'], ['button', 'Continue']] },
          { caption: 'Order placed', alt: 'Confirmation screen with a check mark and an order number.', parts: [['badge', 'check'], ['title', 'Order placed'], ['text', 'Order 0000. We emailed you a receipt.'], ['button', 'Track order']] },
        ],
      },
      {
        title: 'Reset a forgotten password',
        flowType: 'password-reset',
        platform: 'ios',
        appVersion: '1.9',
        capturedAt: '2026-09-05',
        tags: ['email', 'error-state'],
        screens: [
          { caption: 'Wrong password', alt: 'Login form with an error message and a Forgot password link.', parts: [['title', 'Log in'], ['field', 'jo@example.com'], ['field', '••••••••'], ['text', 'That password is not right.'], ['button', 'Log in'], ['text', 'Forgot password?']] },
          { caption: 'Request a reset link', alt: 'Form with an email field and a Send link button.', parts: [['title', 'Reset password'], ['text', 'We will email you a link.'], ['field', 'jo@example.com'], ['button', 'Send link']] },
          { caption: 'Choose a new password', alt: 'Form with a field for the new password and a Save button.', parts: [['title', 'New password'], ['text', 'Use at least 12 characters.'], ['field', '••••••••••••'], ['button', 'Save']] },
        ],
      },
    ],
  },
];

const escapeXml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

function draw(app: SampleApp, screen: SampleScreen): string {
  const [width, height] = [1080, 2160];
  const column = 904;
  const x = (width - column) / 2;
  const middle = width / 2;
  let y = 300;
  const text = (value: string, tx: number, ty: number, size: number, fill: string, extra = '') =>
    `<text x="${tx}" y="${ty}" font-family="Liberation Sans, Arial, sans-serif" font-size="${size}" fill="${fill}" ${extra}>${escapeXml(value)}</text>`;

  const shapes = screen.parts.map(([kind, label = '']) => {
    const top = y;
    switch (kind) {
      case 'title':
        y += 110;
        return text(label, x, top + 72, 68, '#17191c', 'font-weight="700"');
      case 'text':
        y += 100;
        return text(label, x, top + 48, 40, '#5d646e');
      case 'field':
        y += 180;
        return `<rect x="${x}" y="${top}" width="${column}" height="140" rx="24" fill="#fff" stroke="#b9bfc8" stroke-width="3"/>${text(label, x + 40, top + 86, 42, '#17191c')}`;
      case 'button':
        y += 190;
        return `<rect x="${x}" y="${top + 20}" width="${column}" height="140" rx="70" fill="${app.color}"/>${text(label, middle, top + 105, 44, '#fff', 'text-anchor="middle" font-weight="700"')}`;
      case 'row':
        y += 170;
        return `<rect x="${x}" y="${top}" width="110" height="110" rx="24" fill="${app.tint}"/>${text(label, x + 150, top + 70, 44, '#17191c')}<rect x="${x}" y="${top + 138}" width="${column}" height="2" fill="#dfe2e7"/>`;
      case 'image':
        y += 800;
        return `<rect x="${x}" y="${top}" width="${column}" height="720" rx="48" fill="${app.tint}"/><path d="M${middle} ${top + 600}V${top + 300}M${middle} ${top + 430}c-190 0 -210 -150 -210 -210c150 0 210 80 210 210c0 -190 110 -270 230 -270c0 170 -90 270 -230 270" fill="none" stroke="${app.color}" stroke-width="22" stroke-linejoin="round" stroke-linecap="round"/>`;
      case 'badge':
        y += 400;
        return `<circle cx="${middle}" cy="${top + 170}" r="150" fill="${app.tint}"/><circle cx="${middle}" cy="${top + 170}" r="100" fill="${app.color}"/>${label === 'check' ? `<path d="M${middle - 46} ${top + 172}l32 32l60 -64" fill="none" stroke="#fff" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>` : text('?', middle, top + 208, 110, '#fff', 'text-anchor="middle" font-weight="700"')}`;
    }
  });

  const chrome = `${text(app.name, x, 170, 38, app.color, 'font-weight="700"')}<rect x="${middle - 170}" y="${height - 44}" width="340" height="12" rx="6" fill="#17191c"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#fafbfc"/>${chrome}${shapes.join('')}</svg>`;
}

const drawIcon = (app: SampleApp) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="${app.color}"/><path d="${app.glyph}" fill="none" stroke="#fff" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"/></svg>`;

for (const app of samples) {
  const icon = await sharp(Buffer.from(drawIcon(app))).png().toBuffer();
  rmSync(`apps/${app.name.toLowerCase().replace(' ', '-')}`, { recursive: true, force: true });
  for (const { screens, ...flow } of app.flows) {
    const images = await Promise.all(
      screens.map(async (screen) => ({
        caption: screen.caption,
        alt: screen.alt,
        data: await sharp(Buffer.from(draw(app, screen))).png().toBuffer(),
      })),
    );
    writeFiles(process.cwd(), await createFlow(process.cwd(), { app, icon, flow: { ...flow, contributor: 'octocat' }, images }));
  }
}

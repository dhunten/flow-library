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
interface SampleApp { name: string; category: string; website: string; color: string; tint: string; flows: SampleFlow[] }

const samples: SampleApp[] = [
  {
    name: 'Sample Sprout',
    category: 'lifestyle',
    website: 'https://example.com/sprout',
    color: '#1f6f4a',
    tint: '#d9ecdf',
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
    flows: [
      {
        title: 'Guest checkout',
        flowType: 'checkout',
        platform: 'web',
        capturedAt: '2026-11-20',
        tags: ['guest', 'payment'],
        screens: [
          { caption: 'Cart', alt: 'Cart page listing two items with a Check out as guest button.', parts: [['title', 'Your cart'], ['row', 'Notebook, 12.00'], ['row', 'Pen set, 8.00'], ['button', 'Check out as guest']] },
          { caption: 'Delivery address', alt: 'Address form with name and street fields and a Continue button.', parts: [['title', 'Where should it go?'], ['field', 'Jo Sample'], ['field', '1 Example Street'], ['button', 'Continue']] },
          { caption: 'Order placed', alt: 'Confirmation page with a check mark and an order number.', parts: [['badge', 'check'], ['title', 'Order placed'], ['text', 'Order 0000. We emailed you a receipt.'], ['button', 'Track order']] },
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

function draw(platform: Platform, app: SampleApp, screen: SampleScreen): string {
  const [width, height] = platform === 'web' ? [1440, 900] : [1080, 2160];
  const column = platform === 'web' ? 640 : 904;
  const x = (width - column) / 2;
  const middle = width / 2;
  let y = platform === 'web' ? 190 : 300;
  const text = (value: string, tx: number, ty: number, size: number, fill: string, extra = '') =>
    `<text x="${tx}" y="${ty}" font-family="Liberation Sans, Arial, sans-serif" font-size="${size}" fill="${fill}" ${extra}>${escapeXml(value)}</text>`;
  const scale = platform === 'web' ? 0.62 : 1;

  const shapes = screen.parts.map(([kind, label = '']) => {
    const top = y;
    const s = (n: number) => n * scale;
    switch (kind) {
      case 'title':
        y += s(110);
        return text(label, x, top + s(72), s(68), '#17191c', 'font-weight="700"');
      case 'text':
        y += s(100);
        return text(label, x, top + s(48), s(40), '#5d646e');
      case 'field':
        y += s(180);
        return `<rect x="${x}" y="${top}" width="${column}" height="${s(140)}" rx="${s(24)}" fill="#fff" stroke="#b9bfc8" stroke-width="3"/>${text(label, x + s(40), top + s(86), s(42), '#17191c')}`;
      case 'button':
        y += s(190);
        return `<rect x="${x}" y="${top + s(20)}" width="${column}" height="${s(140)}" rx="${s(70)}" fill="${app.color}"/>${text(label, middle, top + s(105), s(44), '#fff', 'text-anchor="middle" font-weight="700"')}`;
      case 'row':
        y += s(170);
        return `<rect x="${x}" y="${top}" width="${s(110)}" height="${s(110)}" rx="${s(24)}" fill="${app.tint}"/>${text(label, x + s(150), top + s(70), s(44), '#17191c')}<rect x="${x}" y="${top + s(138)}" width="${column}" height="2" fill="#dfe2e7"/>`;
      case 'image':
        y += s(800);
        return `<rect x="${x}" y="${top}" width="${column}" height="${s(720)}" rx="${s(48)}" fill="${app.tint}"/><path d="M${middle} ${top + s(600)}V${top + s(300)}M${middle} ${top + s(430)}c${s(-190)} 0 ${s(-210)} ${s(-150)} ${s(-210)} ${s(-210)}c${s(150)} 0 ${s(210)} ${s(80)} ${s(210)} ${s(210)}c0 ${s(-190)} ${s(110)} ${s(-270)} ${s(230)} ${s(-270)}c0 ${s(170)} ${s(-90)} ${s(270)} ${s(-230)} ${s(270)}" fill="none" stroke="${app.color}" stroke-width="${s(22)}" stroke-linejoin="round" stroke-linecap="round"/>`;
      case 'badge':
        y += s(400);
        return `<circle cx="${middle}" cy="${top + s(170)}" r="${s(150)}" fill="${app.tint}"/><circle cx="${middle}" cy="${top + s(170)}" r="${s(100)}" fill="${app.color}"/>${label === 'check' ? `<path d="M${middle - s(46)} ${top + s(172)}l${s(32)} ${s(32)}l${s(60)} ${s(-64)}" fill="none" stroke="#fff" stroke-width="${s(18)}" stroke-linecap="round" stroke-linejoin="round"/>` : text('?', middle, top + s(208), s(110), '#fff', 'text-anchor="middle" font-weight="700"')}`;
    }
  });

  const chrome =
    platform === 'web'
      ? `<rect width="${width}" height="96" fill="#fff"/><rect y="95" width="${width}" height="2" fill="#dfe2e7"/>${text(app.name, 64, 60, 32, app.color, 'font-weight="700"')}`
      : `${text(app.name, x, 170, 38, app.color, 'font-weight="700"')}<rect x="${middle - 170}" y="${height - 44}" width="340" height="12" rx="6" fill="#17191c"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#fafbfc"/>${chrome}${shapes.join('')}</svg>`;
}

for (const app of samples) {
  rmSync(`apps/${app.name.toLowerCase().replace(' ', '-')}`, { recursive: true, force: true });
  for (const { screens, ...flow } of app.flows) {
    const images = await Promise.all(
      screens.map(async (screen) => ({
        caption: screen.caption,
        alt: screen.alt,
        data: await sharp(Buffer.from(draw(flow.platform, app, screen))).png().toBuffer(),
      })),
    );
    writeFiles(process.cwd(), await createFlow(process.cwd(), { app, flow: { ...flow, contributor: 'octocat' }, images }));
  }
}

import { readFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { LABELS, parseIssue } from '../lib/issue.ts';
import { CATEGORIES, FLOW_TYPES, PLATFORMS } from '../lib/schemas.ts';
import { problemComment, readResult, readSubmission } from '../lib/submission.ts';
import { FLOW, library, writeTree } from './helpers.ts';

const asset = (n: number) => `https://github.com/user-attachments/assets/00000000-0000-4000-8000-00000000000${n}`;

const body = (changes: Partial<Record<keyof typeof LABELS, string>> = {}) => {
  const values = {
    appName: 'My App',
    category: 'finance',
    website: 'https://example.com',
    icon: `![icon](${asset(9)})`,
    title: 'Sign up',
    flowType: 'sign-up',
    platform: 'ios',
    appVersion: '_No response_',
    capturedAt: '2026-01-15',
    tags: 'Email, Dark mode',
    screenshots: `<img width="100" height="200" alt="a" src="${asset(1)}" />\n\n![b.png](${asset(2)})`,
    captions: 'Welcome | Welcome screen\n\nEmail | Email form | with one field',
    rules: '- [x] One\n- [X] Two',
    ...changes,
  };
  return Object.entries(LABELS).map(([key, label]) => `### ${label}\r\n\r\n${values[key as keyof typeof LABELS]}`).join('\r\n\r\n');
};
const failure = (changes: Parameters<typeof body>[0]) => {
  try {
    parseIssue(body(changes), 'octocat');
  } catch (error) {
    return (error as Error).message;
  }
  return 'no error';
};

describe('parseIssue', () => {
  it('reads both image styles, captions and optional fields', () => {
    const { app, iconUrl, flow, screens } = parseIssue(body(), 'octocat');
    expect(iconUrl).toBe(asset(9));
    expect(parseIssue(body({ icon: '_No response_' }), 'octocat').iconUrl).toBeUndefined();
    expect(app).toEqual({ name: 'My App', category: 'finance', website: 'https://example.com' });
    expect(flow).toEqual({ title: 'Sign up', flowType: 'sign-up', platform: 'ios', capturedAt: '2026-01-15', contributor: 'octocat', tags: ['email', 'dark-mode'] });
    expect(screens).toEqual([
      { url: asset(1), caption: 'Welcome', alt: 'Welcome screen' },
      { url: asset(2), caption: 'Email', alt: 'Email form | with one field' },
    ]);
  });

  it.each([
    [{ screenshots: '![a](https://evil.example/a.png)', captions: 'a | b' }, 'Screenshot 1 is not an uploaded image'],
    [{ screenshots: `![a](${asset(1)}/../../../x)`, captions: 'a | b' }, 'Screenshot 1 is not an uploaded image'],
    [{ screenshots: `![a](https://github.com@evil.example/user-attachments)`, captions: 'a | b' }, 'not an uploaded image'],
    [{ icon: '![a](https://evil.example/a.png)' }, '"App icon" box must contain exactly one uploaded image'],
    [{ icon: 'see website' }, '"App icon" box must contain exactly one'],
    [{ screenshots: 'see attached' }, 'No screenshots found'],
    [{ captions: 'Welcome | Welcome screen' }, '2 screenshots but 1 caption lines'],
    [{ captions: 'Welcome\nEmail | Form' }, 'Caption line 1 ("Welcome") must be written as'],
    [{ rules: '- [x] One\n- [ ] Two' }, 'rules have to be ticked'],
    [{ title: '_No response_' }, '"Flow title" is empty'],
    [{ title: 'x\n### Platform\nios' }, '"Platform" appears twice'],
  ])('rejects %j', (changes, message) => expect(failure(changes)).toContain(message));

  it('rejects an empty issue', () => expect(() => parseIssue('', 'octocat')).toThrow('Use the "Add a flow" form'));
});

it('the issue form matches the parser and the schemas', () => {
  const form = parse(readFileSync('.github/ISSUE_TEMPLATE/add-flow.yml', 'utf8'));
  const fields = form.body.filter((field: { type: string }) => field.type !== 'markdown');
  expect(fields.map((field: { attributes: { label: string } }) => field.attributes.label)).toEqual(Object.values(LABELS));
  const options = Object.fromEntries(fields.map((field: { id: string; attributes: { options?: string[] } }) => [field.id, field.attributes.options]));
  expect(options['category']).toEqual(CATEGORIES);
  expect(options['flow-type']).toEqual(FLOW_TYPES);
  expect(options['platform']).toEqual(PLATFORMS);
});

describe('submission passed to the publish job', () => {
  it('accepts one flow', async () => {
    const { flowDir, files } = readSubmission(await library({ 'result.json': { ok: true } }));
    expect(flowDir).toBe(FLOW);
    expect(files).toHaveLength(5);
  });

  it.each(['.github/workflows/x.yml', 'package.json', 'apps/my-app/x.sh', `${FLOW}/a/b.webp`, `${FLOW}/x.js`, 'apps/other/app.json', 'apps/my-app/b-ios-2026-01/flow.json'])(
    'refuses %s',
    async (path) => expect(() => readSubmission(writeTree({ [`${FLOW}/flow.json`]: '{}', [path]: 'x' }))).toThrow('Submission'),
  );

  it('refuses links and an empty submission', async () => {
    const root = await library();
    symlinkSync('/etc/passwd', join(root, FLOW, '03-x.webp'));
    expect(() => readSubmission(root)).toThrow('something other than files');
    expect(() => readSubmission(writeTree({ 'result.json': '{}' }))).toThrow('exactly one flow');
  });

  it('treats any unclear result as failed', () => {
    expect(readResult(writeTree({ 'result.json': '{"ok":"yes"}' }))).toEqual({ ok: false, problems: [] });
  });

  it('keeps issue text inside the code block of the comment', () => {
    const comment = problemComment(['a ```\n@everyone ![x](y)']);
    expect(comment.match(/```/g)).toHaveLength(2);
    expect(comment).toContain('- a  @everyone');
  });
});

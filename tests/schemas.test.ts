import { describe, expect, it } from 'vitest';
import { checkApp, checkFlow } from '../lib/schemas.ts';
import { validApp, validFlow } from './helpers.ts';

const flowWith = (changes: object) => checkFlow({ ...validFlow(), ...changes });

describe('app schema', () => {
  it('accepts a valid app', () => expect(checkApp(validApp())).toEqual([]));

  it.each([
    [{ name: undefined }, 'missing required field "name"'],
    [{ name: ' My App' }, '"name" is " My App"; expected plain text'],
    [{ name: 'evil\u202Etxt' }, 'expected plain text'],
    [{ slug: 'My App' }, '"slug" is "My App"; expected lowercase letters'],
    [{ category: 'bank' }, '"category" is "bank"; it must be one of: business'],
    [{ website: 'javascript:alert(1)' }, 'expected a full address starting with https://'],
    [{ website: 'https://user@evil.example' }, 'expected a full address'],
    [{ websit: 'x' }, 'unknown field "websit"'],
  ])('rejects %j', (changes, message) => {
    const data = JSON.parse(JSON.stringify({ ...validApp(), ...changes }));
    expect(checkApp(data).join('\n')).toContain(message);
  });

  it.each([null, [], 'text', 1])('rejects %j instead of an object', (data) => {
    expect(checkApp(data)).toEqual(['the file must be of type object']);
  });
});

describe('flow schema', () => {
  it('accepts a valid flow, with or without appVersion', () => {
    expect(checkFlow(validFlow())).toEqual([]);
    expect(flowWith({ appVersion: '1.2.3 (45)' })).toEqual([]);
  });

  it.each([
    [{ platform: 'windows' }, '"platform" is "windows"; it must be one of: ios, android, web'],
    [{ flowType: 'x' }, '"flowType" is "x"; it must be one of'],
    [{ capturedAt: '2026-02-30' }, 'expected a real date written YYYY-MM-DD'],
    [{ contributor: '@octocat' }, 'expected a GitHub username without the @'],
    [{ tags: ['a', 'a'] }, 'the same entry twice'],
    [{ tags: ['Not OK'] }, '"tags[0]" is "Not OK"'],
    [{ screens: [] }, '"screens" needs at least 1 entry'],
    [{ screens: [{ file: '../x.webp', caption: 'a', alt: 'b' }] }, '"screens[0].file" is "../x.webp"; expected a two-digit number'],
    [{ screens: [{ file: '01-a.webp', caption: 'a' }] }, 'missing required field "alt" in "screens[0]"'],
    [{ title: 'a'.repeat(81) }, 'too long; the limit is 80'],
  ])('rejects %j', (changes, message) => expect(flowWith(changes).join('\n')).toContain(message));
});

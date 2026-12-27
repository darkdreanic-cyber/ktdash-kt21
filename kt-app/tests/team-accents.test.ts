// The colours of single kill teams (src/data/teamAccents.ts): each belongs to a team there is, and words can be read in it and on it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { DataPack, Edition } from '../src/core/types.ts';
import { TEAM_ACCENTS, teamAccent } from '../src/data/teamAccents.ts';

const PACKS: Partial<Record<Edition, string>> = { kt18: 'kt18-battlescribe.json', kt24: 'kt24-ktdash.json' };
const entries = Object.entries(TEAM_ACCENTS).flatMap(([edition, teams]) => Object.entries(teams).map(([id, accent]) => ({ edition: edition as Edition, id, ...accent })));

const light = (hex: string): number => {
  assert.match(hex, /^#[0-9a-f]{6}$/, `${hex}: write a colour as #rrggbb`);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

test('every kill team with a colour of its own is in the published data', () => {
  assert.ok(entries.length > 0);
  for (const { edition, id } of entries) {
    const file = PACKS[edition];
    assert.ok(file, `${edition} has no published pack to look the team up in`);
    const pack = JSON.parse(readFileSync(new URL(`../../data/${file}`, import.meta.url), 'utf8')) as DataPack;
    assert.ok(pack.teams.some((t) => t.id === id), `${edition} has no kill team ${id}`);
  }
});

test('its colour can be read: the words on it, and itself on the ground of the app', () => {
  assert.equal(contrast('#000000', '#ffffff').toFixed(1), '21.0');
  for (const { id, colour, ink } of entries) {
    // #161618 is the page and its cards, #242424 lighter than the glass over a picture ever is, #333333 the head of a small table
    for (const other of [ink, '#161618', '#242424', '#333333']) assert.ok(contrast(colour, other) >= 4.5, `${id}: ${colour} with ${other} is ${contrast(colour, other).toFixed(2)}`);
  }
});

test('a team without an entry, and a side without a known team, stay orange', () => {
  assert.equal(teamAccent('kt24', 'IMP-KAS'), undefined);
  assert.equal(teamAccent('kt24', undefined), undefined);
  assert.equal(teamAccent('kt18', 'AEL-EXO'), undefined);
});

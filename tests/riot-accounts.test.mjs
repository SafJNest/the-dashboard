import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function load(path, replacements = {}) {
  let source = await readFile(new URL(path, import.meta.url), 'utf8');
  for (const [from, to] of Object.entries(replacements)) source = source.replaceAll(from, to);
  const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } });
  const url = `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`;
  return { url, module: await import(url) };
}

const sounds = await load('../src/lib/sounds.ts');
const { RiotAccounts } = (await load('../src/lib/riot-accounts.ts', { "'./sounds'": JSON.stringify(sounds.url) })).module;

const raw = { puuid: 'a', riotId: 'Sun-yx#EU W', region: 'EUW1', level: 312, icon: 29, rank: { tier: 'GOLD_II', lp: 54, wins: 10, losses: 8 }, flexRank: null, masteries: [{ championId: 201, level: 12, points: 250000 }], tracking: true };
const accounts = ['a', 'b', 'c'].map((puuid) => RiotAccounts.parse({ ...raw, puuid }));
const ids = (items) => items.map(({ puuid }) => puuid);

test('linked summoners keep only what the profile shows', () => {
  assert.deepEqual(RiotAccounts.parse(raw), {
    puuid: 'a', riotId: 'Sun-yx#EU W', region: 'EUW1', level: 312, icon: 29,
    rank: { tier: 'GOLD_II', lp: 54, wins: 10, losses: 8 }, flexRank: null, masteries: [{ championId: 201, level: 12, points: 250000 }],
  });
  const old = RiotAccounts.parse({ puuid: 'a', riotId: 'A#B', region: 'EUW1', rank: null, tracking: false });
  assert.deepEqual([old.icon, old.level, old.flexRank, old.masteries], [null, null, null, []]);
  assert.equal(RiotAccounts.parse({ ...raw, rank: null }).rank, null);
  assert.equal(RiotAccounts.parse({ ...raw, rank: { tier: 'UNRANKED', lp: 0 } }).rank, null);
  assert.equal(RiotAccounts.parse({ ...raw, puuid: undefined }), null);
  assert.deepEqual(RiotAccounts.parseList(undefined), []);
});

test('profile links escape the Riot ID and need both parts', () => {
  assert.equal(RiotAccounts.profileUrl(accounts[0]), 'https://iodid.xyz/euw1/summoners/Sun%2Dyx-EU%20W');
  assert.equal(RiotAccounts.profileUrl({ ...accounts[0], riotId: null }), null);
  assert.equal(RiotAccounts.profileUrl({ ...accounts[0], riotId: 'Sunyx#' }), null);
});

test('ranks and regions are readable', () => {
  assert.equal(RiotAccounts.rankLabel({ tier: 'GOLD_II', lp: 54 }), 'Gold II');
  assert.equal(RiotAccounts.rankLabel({ tier: 'MASTER_I', lp: 210 }), 'Master');
  assert.equal(RiotAccounts.rankLabel(null), 'Unranked');
  assert.equal(RiotAccounts.rankDetail({ tier: 'GOLD_II', lp: 54, wins: 10, losses: 8 }), '54 LP · 56% WR');
  assert.equal(RiotAccounts.rankDetail({ tier: 'GOLD_II', lp: 54, wins: 0, losses: 0 }), '54 LP');
  assert.equal(RiotAccounts.emblemUrl({ tier: 'GRANDMASTER_I' }), '/ranks/grandmaster.png');
  assert.equal(RiotAccounts.emblemUrl(null), '/ranks/unranked.png');
  assert.equal(RiotAccounts.regionLabel('EUW1'), 'EUW');
  assert.equal(RiotAccounts.regionLabel('EUN1'), 'EUNE');
});

test('accounts move and unknown ones stay last', () => {
  assert.deepEqual(RiotAccounts.move(accounts, 2, 0), ['c', 'a', 'b']);
  assert.deepEqual(ids(RiotAccounts.sort(accounts, ['c', 'a', 'b'])), ['c', 'a', 'b']);
  assert.deepEqual(ids(RiotAccounts.sort(accounts, ['c', 'gone'])), ['c', 'a', 'b']);
  assert.deepEqual(ids(RiotAccounts.sort(accounts, [])), ['a', 'b', 'c']);
  assert.deepEqual(RiotAccounts.readPuuids(['a', 'a', '', 4, 'b']), ['a', 'b']);
});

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

const match = await load('../src/lib/sound-match.ts');
const { SoundMatch } = match.module;
const { SimilarSounds } = (await load('../src/lib/beebot/similar.server.ts', { "'../sound-match'": JSON.stringify(match.url), "import { SUGGESTED_SOUNDS, type": 'const SUGGESTED_SOUNDS = 4;\nimport { type' })).module;
const { Waveform } = (await load('../src/lib/waveform.ts')).module;

const sound = (id, name, tags = [], plays = 0) => ({ id, name, plays, tags: tags.map((tag) => ({ id: tag, name: tag })) });
const LIBRARY = [sound('1', 'Airhorn', ['meme'], 50), sound('2', 'air_horn_remix', ['meme', 'loud'], 10), sound('3', 'Caffè pagato', [], 5), sound('4', 'Sad violin', ['music'], 90), sound('5', 'lanterna 3', [], 7)];

const page = (items) => ({ ok: true, data: { items, mine: [], nextCursor: null } });
const client = {
  sounds: async ({ q = '', tag }) => page(LIBRARY.filter((item) => (!tag || item.tags.some(({ name }) => name === tag)) && (item.name.toLowerCase().includes(q.toLowerCase()) || item.tags.some(({ name }) => name.includes(q))))),
  suggestions: async (q) => ({ ok: true, data: { sounds: LIBRARY.filter((item) => item.name.toLowerCase().includes(q)), boards: [], tags: [], exact: LIBRARY.some((item) => item.name.toLowerCase().includes(q)) } }),
};
const names = async (q) => (await new SimilarSounds(client).search({ q })).data.items.map((item) => item.name);

test('an exact match is returned as Beebot sends it', async () => {
  const { data } = await new SimilarSounds(client).search({ q: 'airhorn' });
  assert.equal(data.exact, true);
  assert.deepEqual(data.items.map((item) => item.id), ['1']);
});

test('split, inverted, tagged and misspelled queries fall back to the closest sounds', async () => {
  assert.equal((await names('air horn'))[0], 'Airhorn');
  assert.equal((await names('3 lanterna'))[0], 'lanterna 3');
  assert.equal((await names('airhorn meme'))[0], 'Airhorn');
  assert.equal((await names('airhron'))[0], 'Airhorn');
  assert.equal((await new SimilarSounds(client).search({ q: 'air horn' })).data.exact, false);
});

test('unrelated and too short queries stay empty', async () => {
  assert.deepEqual(await names('zzqx'), []);
  assert.deepEqual(SoundMatch.variants('zq'), []);
  assert.deepEqual(SoundMatch.variants('🎺'), []);
});

test('suggestions say when they are only similar', async () => {
  const similar = await new SimilarSounds(client).suggestions('airhron');
  assert.equal(similar.data.exact, false);
  assert.equal(similar.data.sounds[0].name, 'Airhorn');
  assert.equal((await new SimilarSounds(client).suggestions('airhorn')).data.exact, true);
});

test('related sounds share a tag and never repeat the lead', async () => {
  const related = await new SimilarSounds(client).related(LIBRARY[1]);
  assert.deepEqual(related.map((item) => item.id), ['1']);
  assert.deepEqual(await new SimilarSounds(client).related(LIBRARY[2]), []);
});

test('a failed Beebot search is reported, not hidden', async () => {
  const failure = { ok: false, status: 503, code: 'unavailable', message: 'Down', retryAfter: null };
  assert.equal(await new SimilarSounds({ sounds: async () => failure }).search({ q: 'air' }), failure);
});

test('the placeholder waveform is stable for each sound', () => {
  assert.equal(Waveform.placeholder('42'), Waveform.placeholder('42'));
  assert.notEqual(Waveform.placeholder('42'), Waveform.placeholder('43'));
  assert.equal(Waveform.placeholder('42').split('M').length - 1, Waveform.BARS);
});

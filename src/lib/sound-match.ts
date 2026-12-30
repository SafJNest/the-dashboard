import type { SoundCard } from './catalog';

const SEPARATORS = /[\s_-]+/;
const NOT_ALPHANUMERIC = /[^\p{L}\p{N}]/gu;
const ACCENTS = /\p{M}/gu;

export class SoundMatch {
  static readonly WORD_MIN = 2;
  static readonly QUERY_MIN = 3;
  static readonly EDGE = 3;
  static readonly MAX_VARIANTS = 6;
  static readonly MAX_TAGS = 3;
  static readonly CLOSE_ENOUGH = 0.35;

  static flat(value: string) {
    return value.toLowerCase().normalize('NFD').replace(ACCENTS, '').replace(NOT_ALPHANUMERIC, '');
  }

  static variants(query: string) {
    const original = query.trim().toLowerCase();
    const words = original.split(SEPARATORS).filter((word) => word.length >= SoundMatch.WORD_MIN);
    const joined = SoundMatch.flat(original);
    if ( joined.length < SoundMatch.QUERY_MIN ) { return []; }
    const candidates = [joined, ...words, joined.slice(0, SoundMatch.EDGE), joined.slice(-SoundMatch.EDGE)];
    return [...new Set(candidates)].filter((variant) => variant !== original).slice(0, SoundMatch.MAX_VARIANTS);
  }

  static unique(sounds: SoundCard[]) {
    return [...new Map(sounds.map((sound) => [sound.id, sound])).values()];
  }

  static closest(query: string, sounds: SoundCard[]) {
    return SoundMatch.unique(sounds)
      .map((sound) => ({ sound, score: SoundMatch.score(query, sound) }))
      .filter(({ score }) => score >= SoundMatch.CLOSE_ENOUGH)
      .sort((a, b) => b.score - a.score || b.sound.plays - a.sound.plays)
      .map(({ sound }) => sound);
  }

  static related(lead: SoundCard, sounds: SoundCard[]) {
    const tags = new Set(lead.tags.map((tag) => tag.name));
    const shared = (sound: SoundCard) => sound.tags.filter((tag) => tags.has(tag.name)).length;
    return SoundMatch.unique(sounds)
      .filter((sound) => sound.id !== lead.id)
      .sort((a, b) => shared(b) - shared(a) || b.plays - a.plays);
  }

  private static score(query: string, sound: SoundCard) {
    const name = SoundMatch.flat(sound.name);
    const wanted = SoundMatch.flat(query);
    if ( name.includes(wanted) ) { return 2; }
    const fields = [name, ...sound.tags.map((tag) => SoundMatch.flat(tag.name))];
    const words = query.split(SEPARATORS).map(SoundMatch.flat).filter(Boolean);
    const hasEveryWord = words.length > 0 && words.every((word) => fields.some((field) => field.includes(word)));
    return hasEveryWord ? 1 : SoundMatch.likeness(wanted, name);
  }

  private static likeness(a: string, b: string) {
    const own = SoundMatch.pairs(a);
    const other = SoundMatch.pairs(b);
    const common = own.filter((pair) => other.includes(pair)).length;
    return (2 * common) / (own.length + other.length || 1);
  }

  private static pairs(value: string) {
    return Array.from({ length: Math.max(0, value.length - 1) }, (_, index) => value.slice(index, index + 2));
  }
}

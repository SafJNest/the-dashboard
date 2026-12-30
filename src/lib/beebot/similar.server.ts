import { SUGGESTED_SOUNDS, type CatalogFilters, type SoundCard, type SoundMatches, type Suggestions } from '../catalog';
import { SoundMatch } from '../sound-match';
import type { CatalogClient, CatalogResult } from './catalog.server';

export class SimilarSounds {
  private readonly client: CatalogClient;

  constructor(client: CatalogClient) {
    this.client = client;
  }

  async search(filters: CatalogFilters): Promise<CatalogResult<SoundMatches>> {
    const found = await this.client.sounds(filters);
    if ( !found.ok ) { return found; }
    const query = filters.q?.trim() ?? '';
    const hasMatches = found.data.items.length > 0;
    const items = hasMatches || !query ? found.data.items : await this.closest(query, filters);
    return { ok: true, data: { items, nextCursor: found.data.nextCursor, exact: hasMatches } };
  }

  async suggestions(query: string): Promise<CatalogResult<Suggestions>> {
    const found = await this.client.suggestions(query);
    if ( !found.ok || found.data.sounds.length > 0 ) { return found; }
    const sounds = await this.closest(query, {});
    return { ok: true, data: { ...found.data, sounds: sounds.slice(0, SUGGESTED_SOUNDS), exact: false } };
  }

  async related(sound: SoundCard): Promise<SoundCard[]> {
    const tags = sound.tags.slice(0, SoundMatch.MAX_TAGS);
    const sounds = await this.collect(tags.map((tag) => ({ tag: tag.name })));
    return SoundMatch.related(sound, sounds);
  }

  private async closest(query: string, filters: CatalogFilters) {
    const { tag, length, uploaderId } = filters;
    const sounds = await this.collect(SoundMatch.variants(query).map((q) => ({ q, tag, length, uploaderId })));
    return SoundMatch.closest(query, sounds);
  }

  private async collect(searches: CatalogFilters[]) {
    const results = await Promise.all(searches.map((filters) => this.client.sounds(filters)));
    return results.flatMap((result) => {
      if ( result.ok ) { return result.data.items; }
      console.error(`[Beebot] Similar sounds unavailable: ${result.code}`);
      return [];
    });
  }
}

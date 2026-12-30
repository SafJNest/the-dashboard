import { createContextId } from '@qwik.dev/core';
import type { CatalogSort, LengthFilter, SearchType, SoundCard } from '../../lib/catalog';

export interface SearchState {
  query: string;
  submitted: string | null;
  tag: string | null;
  type: SearchType;
  sort: CatalogSort | null;
  length: LengthFilter;
  preview: SoundCard | null;
  attempt: number;
}

export const SearchContext = createContextId<SearchState>('beebot.catalog.search');

export function emptySearch(): SearchState {
  return { query: '', submitted: null, tag: null, type: 'all', sort: null, length: 'any', preview: null, attempt: 0 };
}

export function isFiltered(search: SearchState) {
  return !!search.submitted || search.tag !== null;
}

export function resetSearch(search: SearchState) {
  const { preview, attempt } = search;
  Object.assign(search, emptySearch(), { preview, attempt });
}

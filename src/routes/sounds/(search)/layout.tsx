import { $, component$, noSerialize, Slot, useContext, useSignal, useStore, useTask$, type NoSerialize } from '@qwik.dev/core';
import { routeLoader$, useLocation, type RequestHandler } from '@qwik.dev/router';
import { BoardPads, PadsSkeleton } from '../../../components/catalog/board-pads';
import { isFiltered, resetSearch, SearchContext } from '../../../components/catalog/catalog-context';
import { findSounds, loadRelated, searchBoards } from '../../../components/catalog/catalog-server';
import { TagsSkeleton } from '../../../components/catalog/catalog-states';
import { PlayerDockContext } from '../../../components/catalog/player-dock';
import { LinesSkeleton, SoundLine } from '../../../components/catalog/sound-line';
import { TopResult, TopResultSkeleton } from '../../../components/catalog/top-result';
import { Icon } from '../../../components/dashboard/icons';
import { EmptyState } from '../../../components/empty-state/empty-state';
import { LoadError } from '../../../components/sounds/library-states';
import { isDocumentRequest, loadFailure, loaderResolver } from '../../../lib/beebot.server';
import { CatalogClient } from '../../../lib/beebot/catalog.server';
import {
  BOARDS_PAGE,
  CATALOG_SORT_LABELS,
  CATALOG_SORTS,
  EXPLORE_LATEST,
  EXPLORE_SOUNDS,
  LENGTHS,
  PREVIEW_BOARDS,
  PREVIEW_SOUNDS,
  SEARCH_TYPE_LABELS,
  SEARCH_TYPES,
  type BoardCard,
  type CatalogSort,
  type LengthFilter,
  type SearchType,
  type SoundCard,
} from '../../../lib/catalog';
import { CACHED_LOADER } from '../../../lib/catalog-loaders';
import { requireBoard, requireSound } from '../../../lib/catalog-guard.server';
import { peekValue } from '../../../lib/loader-value';
import { useSoundsSite, useViewer } from '../layout';

const SEARCH_FAILED = 'Search is unavailable right now. Please try again.';

export const useExplore = routeLoader$(async (event) => {
  const result = await new CatalogClient(event).explore();
  return result.ok ? { explore: result.data } : loadFailure(event, result);
}, CACHED_LOADER);

export const useExploreBoards = routeLoader$(async (event) => {
  const result = await new CatalogClient(event).boardCards({ limit: PREVIEW_BOARDS });
  return result.ok ? { boards: result.data.items } : loadFailure(event, result);
}, CACHED_LOADER);

export const onGet: RequestHandler = async (event) => {
  if ( !isDocumentRequest(event) ) { return; }
  const resolveValue = loaderResolver(event);
  resolveValue(useViewer).catch(() => undefined);
  resolveValue(useExploreBoards).catch(() => undefined);
  const explore = resolveValue(useExplore);
  explore.catch(() => undefined);
  await requireSound(event, resolveValue);
  await requireBoard(event, resolveValue);
  const data = await explore;
  const isHome = !event.params.soundId && !event.params.boardId;
  isHome && data.failed && event.status(data.status);
};

interface ResultList<T> {
  items: T[];
  cursor: string | null;
  loading: boolean;
  more: boolean;
  error: string | null;
  ticket: number;
}

const emptyList = <T,>(): ResultList<T> => ({ items: [], cursor: null, loading: false, more: false, error: null, ticket: 0 });

const LoadMore = component$<{ loading: boolean; onLoad$: () => void }>(({ loading, onLoad$ }) => (
  <button type="button" class="button button--secondary load-more" disabled={loading} aria-busy={loading} onClick$={onLoad$}>{loading ? 'Loading…' : 'Load more'}</button>
));

const PlayAll = component$<{ sounds: SoundCard[] }>(({ sounds }) => {
  const dock = useContext(PlayerDockContext);
  if ( sounds.length < 2 ) { return null; }
  return <button type="button" class="text-button" onClick$={() => dock.playAll$(sounds)}><Icon name="play" />Play all</button>;
});

const Filters = component$(() => {
  const search = useContext(SearchContext);
  const explore = peekValue(useExplore());

  const pickType = $((type: SearchType) => {
    search.type = type;
    if ( type !== 'boards' || search.tag === null ) { return; }
    search.tag = null;
    search.query = '';
  });

  const pickTag = $((tag: string) => {
    const next = search.tag === tag ? null : tag;
    search.tag = next;
    search.query = next ? `#${next}` : '';
    search.submitted = null;
    search.type === 'boards' && (search.type = 'all');
  });

  return (
    <div class="filter-bar">
      <div class="filter-bar__tabs" role="group" aria-label="Show">
        {SEARCH_TYPES.map((type) => (
          <button key={type} type="button" class="tab" aria-pressed={search.type === type} onClick$={() => pickType(type)}>
            {type !== 'all' && <Icon name={type === 'sounds' ? 'sounds' : 'soundboards'} />}
            {SEARCH_TYPE_LABELS[type]}
          </button>
        ))}
      </div>
      {explore ? (
        <div class="filter-bar__tags" role="group" aria-label="Popular tags">
          {explore.explore?.popularTags.map((tag) => (
            <button key={tag.id} type="button" class="tag-button" aria-pressed={search.tag === tag.name} onClick$={() => pickTag(tag.name)}>#{tag.name}</button>
          ))}
        </div>
      ) : (
        <TagsSkeleton />
      )}
    </div>
  );
});

const ExploreSections = component$(() => {
  const search = useContext(SearchContext);
  const loader = useExplore();
  const boardsLoader = useExploreBoards();
  const value = peekValue(loader);
  const boards = peekValue(boardsLoader);
  if ( value?.failed ) { return <LoadError message={value.message} retrying={loader.pending} onRetry$={$(() => loader.invalidate())} />; }
  const trending = value?.explore.trending.slice(0, EXPLORE_SOUNDS);
  const latest = value?.explore.latest.slice(0, EXPLORE_LATEST);

  return (
    <div class="explore">
      <section class="explore-section" aria-labelledby="explore-trending" aria-busy={!trending}>
        <div class="explore-section__head">
          <div>
            <h1 id="explore-trending">Trending sounds</h1>
            <p>Press one to hear it.</p>
          </div>
          <div>
            <PlayAll sounds={trending ?? []} />
            <button type="button" class="text-button" onClick$={() => {
              search.sort = null;
              search.type = 'sounds';
            }}>See all</button>
          </div>
        </div>
        <div class="lines lines--three">
          {trending ? trending.map((sound) => <SoundLine key={sound.id} sound={sound} queue={trending} />) : <LinesSkeleton label="Loading trending sounds" count={EXPLORE_SOUNDS} />}
        </div>
      </section>
      <section class="explore-section" aria-labelledby="explore-boards" aria-busy={!boards}>
        <div class="explore-section__head">
          <div>
            <h2 id="explore-boards">Soundboards</h2>
            <p>Many sounds, one keyboard.</p>
          </div>
          <button type="button" class="text-button" onClick$={() => (search.type = 'boards')}>See all</button>
        </div>
        {boards?.failed ? (
          <LoadError message={boards.message} retrying={boardsLoader.pending} onRetry$={$(() => boardsLoader.invalidate())} />
        ) : boards?.boards.length === 0 ? (
          <p class="text-muted">No public soundboards yet.</p>
        ) : (
          <div class="cards">{boards ? boards.boards.map((card) => <BoardPads key={card.board.id} card={card} />) : <PadsSkeleton label="Loading soundboards" />}</div>
        )}
      </section>
      <section class="explore-section" aria-labelledby="explore-latest" aria-busy={!latest}>
        <div class="explore-section__head">
          <h2 id="explore-latest">Just added</h2>
          <div>
            <PlayAll sounds={latest ?? []} />
            <button type="button" class="text-button" onClick$={() => {
              search.sort = 'newest';
              search.type = 'sounds';
            }}>See all</button>
          </div>
        </div>
        <div class="lines lines--three">
          {latest ? latest.map((sound) => <SoundLine key={sound.id} sound={sound} queue={latest} />) : <LinesSkeleton label="Loading new sounds" />}
        </div>
      </section>
    </div>
  );
});

const Results = component$(() => {
  const search = useContext(SearchContext);
  const site = useSoundsSite();
  const viewer = peekValue(useViewer());
  const explore = peekValue(useExplore());
  const sounds = useStore({ ...emptyList<SoundCard>(), exact: true, related: [] as SoundCard[] });
  const boards = useStore<ResultList<BoardCard>>(emptyList());
  const soundRequest = useSignal<NoSerialize<AbortController>>();
  const boardRequest = useSignal<NoSerialize<AbortController>>();
  const query = search.submitted ?? '';
  const isPreview = search.type === 'all';

  const runSounds = $(async (cursor: string | null) => {
    soundRequest.value?.abort();
    const controller = new AbortController();
    soundRequest.value = noSerialize(controller);
    const ticket = ++sounds.ticket;
    const preview = search.type === 'all';
    sounds.loading = true;
    sounds.more = cursor !== null;
    sounds.error = null;
    !cursor && Object.assign(sounds, { items: [], related: [], cursor: null });
    const refine = preview ? { limit: PREVIEW_SOUNDS } : { sort: search.sort, length: search.length };
    const result = await findSounds(controller.signal, { q: search.submitted ?? '', tag: search.tag, cursor, ...refine }).catch(() => null);
    if ( ticket !== sounds.ticket ) { return; }
    sounds.loading = false;
    if ( !result ) { sounds.error = SEARCH_FAILED; return; }
    if ( !result.ok ) { sounds.error = result.message; return; }
    sounds.items = cursor ? [...sounds.items, ...result.data.items] : result.data.items;
    sounds.cursor = result.data.nextCursor;
    !cursor && (sounds.exact = result.data.exact);
    const lead = sounds.items[0];
    const needsRelated = preview && lead && sounds.items.length < PREVIEW_SOUNDS;
    if ( !needsRelated ) { return; }
    const related = await loadRelated(controller.signal, lead).catch(() => []);
    ticket === sounds.ticket && (sounds.related = related);
  });

  const runBoards = $(async (cursor: string | null) => {
    boardRequest.value?.abort();
    const controller = new AbortController();
    boardRequest.value = noSerialize(controller);
    const ticket = ++boards.ticket;
    boards.loading = true;
    boards.more = cursor !== null;
    boards.error = null;
    !cursor && Object.assign(boards, { items: [], cursor: null });
    const limit = search.type === 'all' ? PREVIEW_BOARDS : BOARDS_PAGE;
    const result = await searchBoards(controller.signal, { q: search.submitted ?? '', limit, cursor }).catch(() => null);
    if ( ticket !== boards.ticket ) { return; }
    boards.loading = false;
    if ( !result ) { boards.error = SEARCH_FAILED; return; }
    if ( !result.ok ) { boards.error = result.message; return; }
    boards.items = cursor ? [...boards.items, ...result.data.items] : result.data.items;
    boards.cursor = result.data.nextCursor;
  });

  useTask$(({ track }) => {
    track(() => [search.submitted, search.tag, search.sort, search.length, search.type, search.attempt]);
    const wantsSounds = search.type !== 'boards';
    const wantsBoards = search.type === 'boards' || (search.type === 'all' && search.tag === null);
    wantsSounds && (sounds.loading = true) && runSounds(null);
    wantsBoards && (boards.loading = true) && runBoards(null);
    if ( wantsBoards ) { return; }
    boardRequest.value?.abort();
    Object.assign(boards, emptyList<BoardCard>(), { ticket: boards.ticket + 1 });
  });

  const freshSounds = sounds.loading && !sounds.more;
  const freshBoards = boards.loading && !boards.more;
  const soundsError = sounds.error && <LoadError message={sounds.error} retrying={sounds.loading} onRetry$={$(() => runSounds(sounds.more ? sounds.cursor : null))} />;
  const boardsError = boards.error && <LoadError message={boards.error} retrying={boards.loading} onRetry$={$(() => runBoards(boards.more ? boards.cursor : null))} />;
  const cards = freshBoards ? <PadsSkeleton label="Searching soundboards" /> : boards.items.map((card) => <BoardPads key={card.board.id} card={card} query={query} />);

  if (search.type === 'boards') {
    const isEmpty = !boards.loading && !boards.error && boards.items.length === 0;
    return (
      <div class="explore">
        <section class="explore-section" aria-labelledby="results-boards" aria-busy={boards.loading}>
          <div class="explore-section__head"><h1 id="results-boards">{query ? `Soundboards for “${query}”` : 'All soundboards'}</h1></div>
          <div class="cards cards--stack">{cards}</div>
          {boardsError}
          {isEmpty && <EmptyState icon="soundboards" title="No soundboards found" flight="patrol">Try a shorter word, or look at the sounds.</EmptyState>}
          {boards.cursor && !boards.error && !freshBoards && <LoadMore loading={boards.loading} onLoad$={$(() => runBoards(boards.cursor))} />}
        </section>
      </div>
    );
  }

  if (!isPreview) {
    const isEmpty = !sounds.loading && !sounds.error && sounds.items.length === 0;
    const title = query ? `Similar to “${query}”` : search.tag ? `Sounds tagged #${search.tag}` : 'All sounds';
    return (
      <div class="explore">
        <section class="explore-section" aria-labelledby="results-sounds" aria-busy={sounds.loading}>
          <div class="explore-section__head">
            <div>
              <h1 id="results-sounds">{title}</h1>
              {!freshSounds && !sounds.exact && sounds.items.length > 0 && query && <p>No exact match, these are the closest.</p>}
            </div>
            <div>
              <PlayAll sounds={sounds.items} />
              <label class="visually-hidden" for="catalog-length">Length</label>
              <select id="catalog-length" class="catalog-select" onChange$={(_, element) => (search.length = element.value as LengthFilter)}>
                {(Object.keys(LENGTHS) as LengthFilter[]).map((length) => <option key={length} value={length} selected={search.length === length}>{LENGTHS[length].label}</option>)}
              </select>
              <label class="visually-hidden" for="catalog-sort">Sort</label>
              <select id="catalog-sort" class="catalog-select" onChange$={(_, element) => (search.sort = (element.value || null) as CatalogSort | null)}>
                <option value="" selected={search.sort === null}>{query ? 'Relevance' : 'Most played'}</option>
                {CATALOG_SORTS.filter((sort) => sort !== 'relevance' && sort !== 'mostDisliked' && (sort !== 'popular' || query)).map((sort) => (
                  <option key={sort} value={sort} selected={search.sort === sort}>{CATALOG_SORT_LABELS[sort]}</option>
                ))}
              </select>
            </div>
          </div>
          <div class="lines lines--two">
            {freshSounds ? <LinesSkeleton label="Searching sounds" /> : sounds.items.map((sound) => <SoundLine key={sound.id} sound={sound} queue={sounds.items} query={query} />)}
          </div>
          {soundsError}
          {isEmpty && <EmptyState icon="search" title="Nothing found" flight="patrol">Try a shorter word, or pick a tag above.</EmptyState>}
          {sounds.cursor && !sounds.error && !freshSounds && <LoadMore loading={sounds.loading} onLoad$={$(() => runSounds(sounds.cursor))} />}
        </section>
      </div>
    );
  }

  const lead = sounds.items[0];
  const known = new Set(sounds.items.map((sound) => sound.id));
  const similar = [...sounds.items.slice(1), ...sounds.related.filter((sound) => !known.has(sound.id))].slice(0, PREVIEW_SOUNDS - 1);
  const queue = lead ? [lead, ...similar] : [];
  const noSounds = !freshSounds && !sounds.error && !lead;
  const popular = explore?.explore?.trending.slice(0, EXPLORE_LATEST) ?? [];
  const showBoards = search.tag === null && !sounds.error && (freshBoards || boards.error || boards.items.length > 0);

  return (
    <div class="explore explore--results">
      {freshSounds && (
        <>
          <TopResultSkeleton />
          <section class="explore-section" aria-busy="true"><div class="lines"><LinesSkeleton label="Searching sounds" /></div></section>
        </>
      )}
      {soundsError}
      {lead && (
        <>
          <TopResult key={lead.id} sound={lead} queue={queue} exact={sounds.exact} signedIn={viewer?.signedIn ?? true} loginHref={site.value.loginHref} />
          {similar.length > 0 && (
            <section class="explore-section" aria-labelledby="results-similar">
              <div class="explore-section__head">
                <h1 id="results-similar">{query ? 'Similar sounds' : `More #${search.tag}`}</h1>
                <button type="button" class="text-button" onClick$={() => (search.type = 'sounds')}>See all</button>
              </div>
              <div class="lines">{similar.map((sound) => <SoundLine key={sound.id} sound={sound} queue={queue} query={query} />)}</div>
            </section>
          )}
        </>
      )}
      {showBoards && (
        <section class="explore-section explore-section--wide" aria-labelledby="results-boards" aria-busy={boards.loading}>
          <div class="explore-section__head">
            <h2 id="results-boards">Soundboards</h2>
            {boards.cursor && <button type="button" class="text-button" onClick$={() => (search.type = 'boards')}>See all</button>}
          </div>
          <div class="cards">{cards}</div>
          {boardsError}
        </section>
      )}
      {noSounds && (
        <section class="explore-section explore-section--wide" aria-labelledby="results-none">
          <div class="explore-section__head">
            <div>
              <h1 id="results-none">{query ? `No sound like “${query}”` : `No sounds tagged #${search.tag}`}</h1>
              {popular.length > 0 && <p>These are the most played right now.</p>}
            </div>
            <button type="button" class="text-button" onClick$={() => resetSearch(search)}>All sounds</button>
          </div>
          <div class="lines lines--three">{popular.map((sound) => <SoundLine key={sound.id} sound={sound} queue={popular} />)}</div>
        </section>
      )}
    </div>
  );
});

export default component$(() => {
  const search = useContext(SearchContext);
  const { soundId, boardId } = useLocation().params;
  if ( soundId || boardId ) { return <div class="sounds-page"><Slot /></div>; }
  const isBrowsing = search.type !== 'all' || isFiltered(search);
  return (
    <div class="sounds-page">
      <Filters />
      {isBrowsing ? <Results /> : <ExploreSections />}
    </div>
  );
});

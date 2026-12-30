import { $, component$, noSerialize, sync$, useContext, useSignal, useStore, type NoSerialize } from '@qwik.dev/core';
import { Link, useLocation, useNavigate } from '@qwik.dev/router';
import { boardPath, QUERY_MAX, soundPath, SOUNDS_PATH, SUGGESTED_SOUNDS, type Suggestions } from '../../lib/catalog';
import { formatCompact, formatLength } from '../../lib/sound-stats';
import { Icon } from '../dashboard/icons';
import { Skeleton } from '../skeleton/skeleton';
import { SoundPlayerContext } from '../sounds/sound-player';
import { boardTint } from './board-pads';
import { resetSearch, SearchContext } from './catalog-context';
import { suggestSounds } from './catalog-server';
import { PlayerDockContext } from './player-dock';
import { Highlight } from './sound-items';

const SUGGEST_DELAY_MS = 180;
const SUGGEST_MIN_LENGTH = 2;
const PLACEHOLDERS = [55, 40, 65];
const SEARCH_HOME = `${SOUNDS_PATH}/`;

export const SearchBox = component$(() => {
  const search = useContext(SearchContext);
  const player = useContext(SoundPlayerContext);
  const dock = useContext(PlayerDockContext);
  const location = useLocation();
  const navigate = useNavigate();
  const menu = useStore({ open: false, loading: false, failed: false, found: null as Suggestions | null });
  const timer = useSignal<number | null>(null);
  const request = useSignal<NoSerialize<AbortController>>();

  const cancel = $(() => {
    timer.value !== null && window.clearTimeout(timer.value);
    timer.value = null;
    request.value?.abort();
    request.value = undefined;
    menu.loading = false;
  });

  const suggest = $(async (value: string) => {
    await cancel();
    const query = value.trim().replace(/^#/, '');
    menu.failed = false;
    if ( query.length < SUGGEST_MIN_LENGTH ) { menu.found = null; return; }
    menu.loading = true;
    timer.value = window.setTimeout(async () => {
      timer.value = null;
      const controller = new AbortController();
      request.value = noSerialize(controller);
      const result = await suggestSounds(controller.signal, query).catch(() => null);
      if ( controller.signal.aborted ) { return; }
      request.value = undefined;
      menu.loading = false;
      menu.failed = !result?.ok;
      menu.found = result?.ok ? result.data : null;
    }, SUGGEST_DELAY_MS);
  });

  const close = $(async () => {
    menu.open = false;
    await cancel();
  });

  const goHome = $(async () => {
    location.url.pathname !== SEARCH_HOME && (await navigate(SEARCH_HOME));
  });

  const clear = $(async () => {
    await close();
    menu.found = null;
    resetSearch(search);
    await goHome();
  });

  const showTag = $(async (tag: string) => {
    await close();
    search.query = `#${tag}`;
    search.tag = tag;
    search.submitted = null;
    search.type = 'all';
    search.attempt++;
    await goHome();
  });

  const submit = $(async () => {
    const query = search.query.trim();
    if ( !query ) { await clear(); return; }
    const tag = query.startsWith('#') ? query.slice(1).trim() : '';
    if ( tag ) { await showTag(tag); return; }
    await close();
    search.tag = null;
    search.submitted = query;
    search.type = 'all';
    search.attempt++;
    await goHome();
  });

  const leave = $(async () => {
    await close();
    menu.found = null;
    resetSearch(search);
  });

  const typed = search.query.trim();
  const isTag = typed.startsWith('#');
  const words = typed.replace(/^#/, '');
  const found = menu.found;
  const sounds = isTag ? [] : found?.sounds.slice(0, SUGGESTED_SOUNDS) ?? [];
  const boards = isTag ? [] : found?.boards ?? [];
  const tags = isTag ? found?.tags ?? [] : [];
  const open = menu.open && words.length >= SUGGEST_MIN_LENGTH;
  const nothing = isTag ? 'No tag with this name.' : 'No sound with this name.';
  const similar = sounds.length > 0 ? 'No exact match. Similar sounds:' : nothing;
  const note = found && (isTag ? tags.length === 0 : !found.exact) ? similar : null;

  return (
    <form
      class="finder"
      role="search"
      preventdefault:submit
      onSubmit$={submit}
      onFocusOut$={(event, form) => {
        !form.contains(event.relatedTarget as Node | null) && close();
      }}
      onKeyDown$={[
        sync$((event: KeyboardEvent) => {
          (event.key === 'ArrowDown' || event.key === 'ArrowUp') && event.preventDefault();
        }),
        $((event: KeyboardEvent, form: HTMLFormElement) => {
          if (event.key === 'Escape') {
            form.querySelector('input')?.focus();
            close();
            return;
          }
          const offset = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
          if ( !offset || !open ) { return; }
          const stops = [...form.querySelectorAll<HTMLElement>('input, [data-stop]')];
          const index = stops.findIndex((stop) => stop === event.target);
          stops[(index + offset + stops.length) % stops.length].focus();
        }),
      ]}
    >
      <Icon name="search" />
      <input
        class="finder__input"
        type="search"
        name="q"
        aria-label="Search sounds and soundboards"
        aria-controls="finder-menu"
        aria-expanded={open}
        placeholder="Search sounds and soundboards"
        maxLength={QUERY_MAX}
        autoComplete="off"
        value={search.query}
        onInput$={(_, element) => {
          search.query = element.value;
          menu.open = true;
          suggest(element.value);
        }}
        onFocus$={(_, element) => {
          menu.open = true;
          !menu.found && element.value && suggest(element.value);
        }}
      />
      {search.query && <button type="button" class="icon-button finder__clear" aria-label="Clear search" onClick$={clear}><Icon name="close" /></button>}
      {open && (
        <div id="finder-menu" class="finder__menu" role="group" aria-label="Suggestions" aria-busy={menu.loading} preventdefault:mousedown>
          {menu.loading && !found && (
            <>
              <span class="visually-hidden" role="status">Searching</span>
              {PLACEHOLDERS.map((width) => <div key={width} class="finder__row" aria-hidden="true"><Skeleton width="2.75rem" height="2.75rem" /><Skeleton width={`${width}%`} /></div>)}
            </>
          )}
          {menu.failed && <p role="alert">Beebot is not answering. Try again in a moment.</p>}
          {note && <p role="status">{note}</p>}
          {sounds.map((sound) => {
            const playing = player.state.soundId === sound.id && player.state.playing;
            return (
              <div key={sound.id} class="finder__row">
                <Link href={soundPath(sound.id)} class="finder__go" data-stop aria-label={`Open ${sound.name}`} prefetchData="off" onClick$={() => {
                  search.preview = sound;
                  leave();
                }} />
                <button type="button" class={['pad-play', playing && 'pad-play--on']} aria-label={`${playing ? 'Pause' : 'Play'} ${sound.name}`} aria-busy={player.state.soundId === sound.id && player.state.loading} disabled={!sound.audioUrl} onClick$={() => dock.play$(sound, sounds)}><Icon name={playing ? 'pause' : 'play'} /></button>
                <span class="line__name"><Highlight text={sound.name} query={words} /></span>
                <span class="line__meta">{sound.uploader.name}</span>
                <span class="line__length">{formatLength(sound.durationMs)}</span>
              </div>
            );
          })}
          {boards.map((board) => (
            <div key={board.id} class="finder__row">
              <Link href={boardPath(board.id)} class="finder__go" data-stop aria-label={`Open soundboard ${board.name}`} prefetchData="off" onClick$={leave} />
              <span class="finder__board" style={{ '--tint': boardTint(board.id) }} aria-hidden="true"><Icon name="soundboards" /></span>
              <span class="line__name"><Highlight text={board.name} query={words} /></span>
              <span class="line__meta">Soundboard</span>
            </div>
          ))}
          {tags.map((tag) => (
            <button key={tag.id} type="button" class="finder__row finder__tag" data-stop onClick$={() => showTag(tag.name)}>
              <span class="line__name">#{tag.name}</span>
              <span class="line__meta">{formatCompact(tag.soundCount)} sounds</span>
            </button>
          ))}
          <button type="submit" class="finder__more" data-stop>
            <span>{isTag ? `Sounds tagged ${typed}` : `Similar to “${typed}”`}</span>
            <kbd>Enter</kbd>
          </button>
        </div>
      )}
    </form>
  );
});

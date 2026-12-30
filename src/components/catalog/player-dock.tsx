import { $, component$, createContextId, Slot, useContext, useContextProvider, useSignal, useStore, useTask$, type QRL } from '@qwik.dev/core';
import { Link } from '@qwik.dev/router';
import { playCommand, soundPath, type CatalogVote, type SoundCard, type SoundVoteResult } from '../../lib/catalog';
import type { SoundUser } from '../../lib/sounds';
import { formatLength } from '../../lib/sound-stats';
import { Icon } from '../dashboard/icons';
import { SoundPlayerContext } from '../sounds/sound-player';
import { SoundWave } from '../sounds/sound-wave';
import { recordPlay, voteSound } from './catalog-server';
import { CopyCommand } from './copy-buttons';
import { LoginGate } from './login-gate';

const VOTE_FAILED = 'Your vote could not be sent. Please try again.';

export interface Track extends Pick<SoundCard, 'id' | 'name' | 'audioUrl' | 'durationMs'> {
  uploader: SoundUser | null;
  viewer?: SoundCard['viewer'];
  boardId?: string;
}

interface DockState {
  track: Track | null;
  queue: Track[];
  continuous: boolean;
  votes: Record<string, SoundVoteResult>;
}

export interface PlayerDockApi {
  state: DockState;
  play$: QRL<(track: Track, queue?: Track[]) => Promise<void>>;
  playAll$: QRL<(queue: Track[]) => Promise<void>>;
  seek$: QRL<(track: Track, time: number) => Promise<void>>;
  step$: QRL<(offset: number) => Promise<void>>;
  vote$: QRL<(soundId: string, vote: CatalogVote) => Promise<string | null>>;
}

export const PlayerDockContext = createContextId<PlayerDockApi>('beebot.catalog.player-dock');

export const PlayerDock = component$(() => {
  const player = useContext(SoundPlayerContext);
  const state = useStore<DockState>({ track: null, queue: [], continuous: false, votes: {} });
  const playback = useSignal<string | null>(null);

  const play$ = $(async (track: Track, queue?: Track[]) => {
    state.continuous = state.continuous && state.track?.id === track.id;
    state.track = track;
    state.queue = queue ?? state.queue;
    await player.toggle$(track.id, track.audioUrl);
  });

  const start = $(async (track: Track) => {
    const isLoaded = player.state.soundId === track.id && player.state.failed !== track.id;
    state.track = track;
    if ( isLoaded && track.audioUrl ) { await player.seek$(track.id, track.audioUrl, 0); return; }
    await player.toggle$(track.id, track.audioUrl);
  });

  const playAll$ = $(async (queue: Track[]) => {
    const playable = queue.filter((track) => track.audioUrl);
    if ( playable.length === 0 ) { return; }
    state.queue = playable;
    state.continuous = true;
    await start(playable[0]);
  });

  const seek$ = $(async (track: Track, time: number) => {
    if ( !track.audioUrl ) { return; }
    state.track = track;
    await player.seek$(track.id, track.audioUrl, time);
  });

  const step$ = $(async (offset: number) => {
    const { queue, track } = state;
    if ( queue.length === 0 ) { return; }
    const index = queue.findIndex((item) => item.id === track?.id);
    await start(queue[(index + offset + queue.length) % queue.length]);
  });

  const vote$ = $(async (soundId: string, vote: CatalogVote) => {
    const result = await voteSound(soundId, vote).catch(() => null);
    if ( !result?.ok ) { return result?.message ?? VOTE_FAILED; }
    state.votes = { ...state.votes, [soundId]: result.data };
    return null;
  });

  useTask$(({ track }) => {
    const soundId = track(() => player.state.soundId);
    const playing = track(() => player.state.playing);
    const ended = track(() => player.state.ended);
    const current = state.track;
    if (ended) {
      playback.value = null;
      const isLast = state.queue.at(-1)?.id === current?.id;
      state.continuous && !isLast && step$(1);
      isLast && (state.continuous = false);
      return;
    }
    if ( !playing || !soundId || current?.id !== soundId || playback.value === soundId ) { return; }
    playback.value = soundId;
    recordPlay(soundId, crypto.randomUUID(), current.boardId ?? null).then(
      (result) => !result.ok && console.error('[PlayerDock] Play not recorded.', result.message),
      (failure: unknown) => console.error('[PlayerDock] Play not recorded.', failure),
    );
  });

  useContextProvider(PlayerDockContext, { state, play$, playAll$, seek$, step$, vote$ });

  return <Slot />;
});

export const PlayerBar = component$<{ signedIn: boolean; loginHref: string }>(({ signedIn, loginHref }) => {
  const player = useContext(SoundPlayerContext);
  const dock = useContext(PlayerDockContext);
  const gate = useSignal(false);
  const voting = useSignal(false);
  const error = useSignal<string | null>(null);
  const track = dock.state.track;

  const like = $(async (soundId: string, isLiked: boolean) => {
    if ( !signedIn ) { gate.value = true; return; }
    if ( voting.value ) { return; }
    voting.value = true;
    error.value = await dock.vote$(soundId, isLiked ? null : 'LIKE');
    voting.value = false;
  });

  if ( !track ) { return null; }
  const playing = player.state.soundId === track.id && player.state.playing;
  const loading = player.state.soundId === track.id && player.state.loading;
  const failed = player.state.failed === track.id;
  const known = dock.state.votes[track.id];
  const liked = (known ? known.vote : track.viewer?.vote) === 'LIKE';
  const alone = dock.state.queue.length < 2;

  return (
    <section class="dock" aria-label="Player">
      <div class="dock__inner">
        <div class="dock__controls">
          <button type="button" class="icon-button dock__wide" aria-label="Previous sound" disabled={alone} onClick$={() => dock.step$(-1)}><Icon name="previous" /></button>
          <button type="button" class="pad-play pad-play--on" aria-label={`${playing ? 'Pause' : 'Play'} ${track.name}`} aria-busy={loading} onClick$={() => dock.play$(track)}><Icon name={playing ? 'pause' : 'play'} /></button>
          <button type="button" class="icon-button dock__wide" aria-label="Next sound" disabled={alone} onClick$={() => dock.step$(1)}><Icon name="next" /></button>
        </div>
        <Link href={soundPath(track.id)} class="dock__now" aria-label={`Open ${track.name}`} prefetchData="off">
          <span class="line__name">{track.name}</span>
          <span class="line__meta" role={failed || error.value ? 'alert' : undefined}>{failed ? 'This sound could not be played.' : error.value ?? track.uploader?.name}</span>
        </Link>
        <div class="dock__wave dock__wide">
          <SoundWave key={track.id} soundId={track.id} url={track.audioUrl} />
          <span class="line__length">{formatLength(track.durationMs)}</span>
        </div>
        <div class="dock__actions">
          <button type="button" class="icon-button" aria-label={`Like ${track.name}`} aria-pressed={liked} aria-busy={voting.value} onClick$={() => like(track.id, liked)}><Icon name="heart" /></button>
          <span class="dock__wide"><CopyCommand key={track.id} command={playCommand(track.id)} /></span>
          {gate.value && <LoginGate title="Log in to rate sounds" text="Likes push good sounds up in search. One click with Discord." loginHref={loginHref} onClose$={() => (gate.value = false)} />}
        </div>
      </div>
    </section>
  );
});

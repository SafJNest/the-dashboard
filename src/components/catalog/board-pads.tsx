import { component$, useContext } from '@qwik.dev/core';
import { Link } from '@qwik.dev/router';
import { boardPath, type BoardCard } from '../../lib/catalog';
import type { BoardSound } from '../../lib/soundboards';
import { Icon } from '../dashboard/icons';
import { Skeleton } from '../skeleton/skeleton';
import { SoundPlayerContext } from '../sounds/sound-player';
import { PlayerDockContext } from './player-dock';

const PADS = 8;
const TINTS = ['#8b7cf6', '#ff6b57', '#2fbf8a', '#f472b6', '#4f9cf9', '#38bdd8'];

export function boardTint(boardId: string) {
  const sum = [...boardId].reduce((total, char) => total * 31 % 9973 + char.charCodeAt(0), 0);
  return TINTS[sum % TINTS.length];
}

function matchingFirst(sounds: BoardSound[], query: string) {
  const isMatch = (sound: BoardSound) => query !== '' && sound.name.toLowerCase().includes(query);
  return [...sounds.filter(isMatch), ...sounds.filter((sound) => !isMatch(sound))].map((sound) => ({ sound, match: isMatch(sound) }));
}

export const BoardPads = component$<{ card: BoardCard; query?: string }>(({ card, query = '' }) => {
  const player = useContext(SoundPlayerContext);
  const dock = useContext(PlayerDockContext);
  const { board, sounds } = card;
  const href = boardPath(board.id);
  const ordered = matchingFirst(sounds, query.trim().toLowerCase());
  const overflow = ordered.length > PADS;
  const pads = ordered.slice(0, overflow ? PADS - 1 : PADS);
  const queue = ordered.map(({ sound }) => ({ ...sound, boardId: board.id }));
  const count = sounds.length || board.soundCount;

  return (
    <article class="pads" style={{ '--tint': boardTint(board.id) }}>
      {pads.length > 0 ? (
        <div class="pads__grid" role="group" aria-label={`${board.name} keys`}>
          {pads.map(({ sound, match }) => {
            const playing = player.state.soundId === sound.id && dock.state.track?.boardId === board.id && player.state.playing;
            return (
              <button key={sound.id} type="button" class={['pad', match && 'pad--match', playing && 'pad--on']} aria-label={`${playing ? 'Pause' : 'Play'} ${sound.name}`} disabled={!sound.audioUrl} onClick$={() => dock.play$({ ...sound, boardId: board.id }, queue)}>
                <span>{sound.name}</span>
              </button>
            );
          })}
          {overflow && <Link href={href} class="pad pad--more" aria-label={`See all ${ordered.length} sounds of ${board.name}`} prefetchData="off">+{ordered.length - pads.length}</Link>}
        </div>
      ) : (
        <Link href={href} class="pads__grid pads__grid--empty" aria-label={`Open ${board.name}`} prefetchData="off"><Icon name="soundboards" /></Link>
      )}
      <div class="pads__caption">
        <div>
          <b>{board.name}</b>
          <p>{count === null ? 'Soundboard' : `${count} ${count === 1 ? 'sound' : 'sounds'}`}</p>
        </div>
        <Link href={href} class="button button--secondary" aria-label={`Open ${board.name}`} prefetchData="off">Open</Link>
      </div>
    </article>
  );
});

export function PadsSkeleton({ label, count = 3 }: { label: string; count?: number }) {
  return (
    <>
      <span class="visually-hidden" role="status">{label}</span>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} class="pads" aria-hidden="true">
          <Skeleton width="100%" height="10.375rem" />
          <Skeleton width="50%" />
        </div>
      ))}
    </>
  );
}

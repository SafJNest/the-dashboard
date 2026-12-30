import { $, component$, useContext, useSignal } from '@qwik.dev/core';
import type { CatalogVote, SoundCard } from '../../lib/catalog';
import { formatCount, formatLength } from '../../lib/sound-stats';
import { Icon } from '../dashboard/icons';
import { Skeleton } from '../skeleton/skeleton';
import { SoundPlayerContext } from '../sounds/sound-player';
import { SoundWave } from '../sounds/sound-wave';
import { LoginGate } from './login-gate';
import { PlayerDockContext } from './player-dock';

export const BigPlayer = component$<{ sound: SoundCard; queue: SoundCard[] }>(({ sound, queue }) => {
  const player = useContext(SoundPlayerContext);
  const dock = useContext(PlayerDockContext);
  const current = player.state.soundId === sound.id;
  const playing = current && player.state.playing;
  return (
    <>
      <div class="big-player">
        <button type="button" class="pad-play pad-play--on" aria-label={`${playing ? 'Pause' : 'Play'} ${sound.name}`} aria-busy={current && player.state.loading} disabled={!sound.audioUrl} onClick$={() => dock.play$(sound, queue)}>
          <Icon name={playing ? 'pause' : 'play'} />
        </button>
        <SoundWave key={sound.id} soundId={sound.id} url={sound.audioUrl} onSeek$={$((time: number) => dock.seek$(sound, time))} />
        <span class="line__length">{formatLength(sound.durationMs)}</span>
      </div>
      {player.state.failed === sound.id && <p class="callout callout--danger" role="alert">This sound could not be played.</p>}
    </>
  );
});

interface SoundVotesProps {
  sound: SoundCard;
  live: boolean;
  signedIn: boolean;
  loginHref: string;
}

export const SoundVotes = component$<SoundVotesProps>(({ sound, live, signedIn, loginHref }) => {
  const dock = useContext(PlayerDockContext);
  const gate = useSignal(false);
  const voting = useSignal(false);
  const error = useSignal<string | null>(null);
  const votes = dock.state.votes[sound.id] ?? { likes: sound.likes, dislikes: sound.dislikes, vote: sound.viewer?.vote ?? null };

  const react = $(async (next: Exclude<CatalogVote, null>) => {
    if ( !signedIn ) { gate.value = true; return; }
    if ( voting.value ) { return; }
    voting.value = true;
    error.value = await dock.vote$(sound.id, votes.vote === next ? null : next);
    voting.value = false;
  });

  return (
    <div class="catalog-anchor">
      <div class="catalog-react" role="group" aria-label={`Rate ${sound.name}`} aria-busy={!live || voting.value}>
        <button type="button" class="catalog-react__button" aria-pressed={live && votes.vote === 'LIKE'} aria-label={live ? `Like, ${votes.likes} likes` : 'Like'} disabled={!live} onClick$={() => react('LIKE')}>
          <Icon name="heart" />{live ? formatCount(votes.likes) : <Skeleton width="2ch" />}
        </button>
        <button type="button" class="catalog-react__button catalog-react__button--down" aria-pressed={live && votes.vote === 'DISLIKE'} aria-label={live ? `Dislike, ${votes.dislikes} dislikes` : 'Dislike'} disabled={!live} onClick$={() => react('DISLIKE')}>
          <Icon name="dislike" />{live ? formatCount(votes.dislikes) : <Skeleton width="2ch" />}
        </button>
      </div>
      {gate.value && <LoginGate title="Log in to rate sounds" text="Likes push good sounds up in search. One click with Discord." loginHref={loginHref} onClose$={() => (gate.value = false)} />}
      {error.value && <p class="callout callout--danger" role="alert">{error.value}</p>}
    </div>
  );
});

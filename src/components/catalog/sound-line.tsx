import { component$, useContext } from '@qwik.dev/core';
import { Link } from '@qwik.dev/router';
import { soundPath, type SoundCard } from '../../lib/catalog';
import { formatLength } from '../../lib/sound-stats';
import { Waveform } from '../../lib/waveform';
import { Icon } from '../dashboard/icons';
import { Skeleton } from '../skeleton/skeleton';
import { SoundPlayerContext } from '../sounds/sound-player';
import { SearchContext } from './catalog-context';
import { PlayerDockContext } from './player-dock';
import { Highlight } from './sound-items';

const MiniWave = component$<{ soundId: string }>(({ soundId }) => {
  const player = useContext(SoundPlayerContext);
  const progress = player.state.soundId === soundId ? player.state.progress : 0;
  const path = Waveform.placeholder(soundId);
  return (
    <span class="mini-wave" aria-hidden="true" style={{ '--progress': progress }}>
      <svg viewBox={Waveform.VIEW_BOX} preserveAspectRatio="none"><path d={path} /></svg>
      <svg viewBox={Waveform.VIEW_BOX} preserveAspectRatio="none"><path d={path} /></svg>
    </span>
  );
});

interface SoundLineProps {
  sound: SoundCard;
  queue: SoundCard[];
  query?: string;
}

export const SoundLine = component$<SoundLineProps>(({ sound, queue, query = '' }) => {
  const search = useContext(SearchContext);
  const player = useContext(SoundPlayerContext);
  const dock = useContext(PlayerDockContext);
  const current = player.state.soundId === sound.id;
  const playing = current && player.state.playing;
  const failed = player.state.failed === sound.id;
  return (
    <div class={['line', current && 'line--on']}>
      <button type="button" class="line__hit" aria-label={`${playing ? 'Pause' : 'Play'} ${sound.name}`} aria-busy={current && player.state.loading} disabled={!sound.audioUrl} onClick$={() => dock.play$(sound, queue)} />
      <span class="pad-play" aria-hidden="true"><Icon name={playing ? 'pause' : 'play'} /></span>
      <span class="line__body">
        <span class="line__row">
          <span class="line__name"><Highlight text={sound.name} query={query} /></span>
          <span class="line__meta" role={failed ? 'alert' : undefined}>{failed ? 'Could not be played' : sound.uploader.name}</span>
        </span>
        <span class="line__row line__row--wave">
          <MiniWave soundId={sound.id} />
          <span class="line__length">{formatLength(sound.durationMs)}</span>
        </span>
      </span>
      <Link href={soundPath(sound.id)} class="icon-button line__open" aria-label={`Open ${sound.name}`} prefetchData="off" onClick$={() => (search.preview = sound)}><Icon name="chevronRight" /></Link>
    </div>
  );
});

export function LinesSkeleton({ label, count = 6 }: { label: string; count?: number }) {
  return (
    <>
      <span class="visually-hidden" role="status">{label}</span>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} class="line" aria-hidden="true">
          <Skeleton width="3rem" height="3rem" />
          <span class="line__body">
            <Skeleton width={`${35 + ((index * 17) % 35)}%`} />
            <Skeleton width="100%" height="1rem" />
          </span>
        </div>
      ))}
    </>
  );
}

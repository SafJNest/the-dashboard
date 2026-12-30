import { component$, useContext } from '@qwik.dev/core';
import { Link } from '@qwik.dev/router';
import { creatorPath, playCommand, soundPath, type SoundCard } from '../../lib/catalog';
import { formatCompact } from '../../lib/sound-stats';
import { Icon } from '../dashboard/icons';
import { Skeleton } from '../skeleton/skeleton';
import { BigPlayer, SoundVotes } from './big-player';
import { SearchContext } from './catalog-context';
import { CommandBox } from './copy-buttons';
import { PersonAvatar, SoundThumb } from './sound-items';

interface TopResultProps {
  sound: SoundCard;
  queue: SoundCard[];
  exact: boolean;
  signedIn: boolean;
  loginHref: string;
}

export const TopResult = component$<TopResultProps>(({ sound, queue, exact, signedIn, loginHref }) => {
  const search = useContext(SearchContext);
  return (
    <article class="item item--panel" aria-label={sound.name}>
      <header class="item__head">
        <span class="item__kind"><Icon name="sounds" />{exact ? 'Top result' : 'No exact match, this is the closest'}</span>
        <div class="item__title">
          {sound.imageUrl && <SoundThumb sound={sound} />}
          <h2>{sound.name}</h2>
        </div>
        <div class="item__by">
          <a href={creatorPath(sound.uploader.id)}><PersonAvatar user={sound.uploader} size={24} />{sound.uploader.name}</a>
          <span>{formatCompact(sound.plays)} plays</span>
        </div>
      </header>
      <BigPlayer sound={sound} queue={queue} />
      <div class="item__actions">
        <SoundVotes sound={sound} live signedIn={signedIn} loginHref={loginHref} />
        <Link href={soundPath(sound.id)} class="button button--secondary" prefetchData="off" onClick$={() => (search.preview = sound)}>Open</Link>
      </div>
      <CommandBox command={playCommand(sound.id)} />
    </article>
  );
});

export function TopResultSkeleton() {
  return (
    <div class="item item--panel" aria-busy="true">
      <Skeleton width="30%" />
      <Skeleton width="70%" height="2.5rem" />
      <Skeleton width="100%" height="4.5rem" />
      <Skeleton width="60%" height="2.75rem" />
    </div>
  );
}

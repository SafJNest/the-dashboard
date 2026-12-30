import { component$, useContext } from '@qwik.dev/core';
import { Link } from '@qwik.dev/router';
import { creatorPath, playCommand, soundPath, SOUNDS_PATH, type SoundCard } from '../../lib/catalog';
import { useSimilarSounds } from '../../lib/catalog-loaders';
import { peekValue } from '../../lib/loader-value';
import { SoundLibrary } from '../../lib/sound-library';
import { formatCompact } from '../../lib/sound-stats';
import { Icon } from '../dashboard/icons';
import { AddToBoard } from './add-to-board';
import { BackLink } from './back-link';
import { BigPlayer, SoundVotes } from './big-player';
import { SearchContext } from './catalog-context';
import { CommandBox, CopyLink } from './copy-buttons';
import { PersonAvatar, SoundThumb } from './sound-items';
import { LinesSkeleton, SoundLine } from './sound-line';
import { GlobalGreet, LoaderComments } from './sound-panel';

const DATE_FORMAT: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
const SIMILAR_SOUNDS = 7;

const SimilarSounds = component$<{ soundId: string }>(({ soundId }) => {
  const value = peekValue(useSimilarSounds());
  const items = value?.soundId === soundId ? value.items.slice(0, SIMILAR_SOUNDS) : null;
  if ( items?.length === 0 ) { return null; }
  return (
    <aside class="explore-section" aria-labelledby="similar-sounds" aria-busy={!items}>
      <div class="explore-section__head"><h2 id="similar-sounds">Similar sounds</h2></div>
      <div class="lines">
        {items ? items.map((sound) => <SoundLine key={sound.id} sound={sound} queue={items} />) : <LinesSkeleton label="Loading similar sounds" />}
      </div>
    </aside>
  );
});

interface SoundPageProps {
  sound: SoundCard;
  live: SoundCard | null;
  signedIn: boolean;
  loginHref: string;
  greetId: string | null;
}

export const SoundPage = component$<SoundPageProps>(({ sound, live, signedIn, loginHref, greetId }) => {
  const search = useContext(SearchContext);
  const current = live ?? sound;
  const owned = current.viewer?.ownedByMe === true;
  const uploaded = sound.createdAt ? new Date(sound.createdAt).toLocaleDateString('en-US', DATE_FORMAT) : null;

  return (
    <div class="explore explore--sound">
      <article class="item" aria-label={sound.name}>
        <header class="item__head">
          <BackLink />
          <div class="item__title">
            {current.imageUrl && <SoundThumb sound={current} size="lg" />}
            <h1>{sound.name}</h1>
          </div>
          <div class="item__by">
            <a href={creatorPath(sound.uploader.id)}><PersonAvatar user={sound.uploader} size={24} />{owned ? 'You' : sound.uploader.name}</a>
            {!sound.public && <span class="badge">Private</span>}
            {live && <span>{formatCompact(live.plays)} plays</span>}
            {uploaded && <span>{uploaded}</span>}
          </div>
        </header>

        <BigPlayer sound={sound} queue={[sound]} />

        <div class="item__actions">
          <SoundVotes sound={current} live={live !== null} signedIn={signedIn} loginHref={loginHref} />
          <AddToBoard soundId={sound.id} soundName={sound.name} signedIn={signedIn} loginHref={loginHref} />
          <GlobalGreet soundId={sound.id} greetId={greetId} signedIn={signedIn} loginHref={loginHref} />
          {sound.public && <CopyLink path={soundPath(sound.id)} />}
          {owned && <a href={SoundLibrary.myPath(sound.id)} class="button button--secondary"><Icon name="edit" />Manage</a>}
        </div>

        <CommandBox command={playCommand(sound.id)} />

        {sound.description && <p class="sound-card__description">{sound.description}</p>}
        {sound.tags.length > 0 && (
          <div class="catalog-filters__tags" aria-label="Tags">
            {sound.tags.map((tag) => (
              <Link key={tag.id} href={`${SOUNDS_PATH}/`} class="catalog-tag" prefetchData="off" onClick$={() => {
                search.query = `#${tag.name}`;
                search.tag = tag.name;
                search.submitted = null;
                search.type = 'all';
              }}>#{tag.name}</Link>
            ))}
          </div>
        )}

        <LoaderComments live={live} soundId={sound.id} loginHref={loginHref} signedIn={signedIn} />
      </article>
      <SimilarSounds soundId={sound.id} />
    </div>
  );
});

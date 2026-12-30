import { $, component$ } from '@qwik.dev/core';
import { useLocation, type DocumentHead } from '@qwik.dev/router';
import { boardPath, NOT_FOUND_STATUS } from '../../lib/catalog';
import { useBoardCard } from '../../lib/catalog-loaders';
import { peekValue } from '../../lib/loader-value';
import { pageHead } from '../../lib/seo';
import { useExploreBoards } from '../../routes/sounds/(search)/layout';
import { useSoundsSite, useViewer } from '../../routes/sounds/layout';
import { LoadError } from '../sounds/library-states';
import { BackLink } from './back-link';
import { BoardPads, boardTint } from './board-pads';
import { BoardPanel } from './board-panel';
import { PanelSkeleton } from './catalog-states';

const MoreBoards = component$<{ boardId: string }>(({ boardId }) => {
  const boards = peekValue(useExploreBoards())?.boards?.filter((card) => card.board.id !== boardId) ?? [];
  if ( boards.length === 0 ) { return null; }
  return (
    <section class="explore-section" aria-labelledby="more-boards">
      <div class="explore-section__head"><h2 id="more-boards">More soundboards</h2></div>
      <div class="cards">{boards.map((card) => <BoardPads key={card.board.id} card={card} />)}</div>
    </section>
  );
});

export const BoardRoute = component$(() => {
  const site = useSoundsSite();
  const viewer = peekValue(useViewer());
  const loader = useBoardCard();
  const boardId = useLocation().params.boardId;
  const value = peekValue(loader);
  const current = value?.boardId === boardId ? value : undefined;

  if (current?.failed) {
    const retry = current.status === NOT_FOUND_STATUS ? undefined : $(() => loader.invalidate());
    return <div class="item"><BackLink /><LoadError message={current.message} retrying={loader.pending} onRetry$={retry} /></div>;
  }
  if ( !current?.detail ) { return <PanelSkeleton />; }
  return (
    <div class="explore explore--board" style={{ '--tint': boardTint(boardId) }}>
      <BackLink />
      <BoardPanel
        key={boardId}
        detail={current.detail}
        owner={current.owner}
        mode="public"
        viewerId={viewer?.profile?.id ?? null}
        signedIn={viewer?.signedIn ?? true}
        loginHref={site.value.loginHref}
      />
      <MoreBoards boardId={boardId} />
    </div>
  );
});

export const boardHead: DocumentHead = ({ resolveValue, url }) => {
  const data = resolveValue(useBoardCard);
  if ( data.failed ) { return { title: 'Beebot soundboards' }; }
  const { board, sounds } = data.detail;
  const by = data.owner ? ` by ${data.owner.name}` : '';
  return pageHead(url, {
    title: `${board.name} · Beebot soundboards`,
    description: `Play ${board.name}${by}: ${sounds.length} ${sounds.length === 1 ? 'sound' : 'sounds'} on the keys, on Beebot.`,
    path: boardPath(board.id),
    image: board.thumbnailUrl ?? sounds.find((sound) => sound.imageUrl)?.imageUrl ?? null,
    indexed: board.public,
  });
};

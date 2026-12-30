import { $, component$, sync$, useComputed$, useSignal } from '@qwik.dev/core';
import { Form } from '@qwik.dev/router';
import { RiotAccounts, type RiotAccount } from '../../lib/riot-accounts';
import { formatCompact } from '../../lib/sound-stats';
import { useAccount, useSortRiotAccounts } from '../../routes/dashboard/layout';
import { Icon } from './icons';
import { SaveDock } from './save-dock';

function RiotAccountRank({ rank, flexRank }: Pick<RiotAccount, 'rank' | 'flexRank'>) {
  const shown = rank ?? flexRank;
  const queue = !rank && flexRank ? 'Flex' : 'Solo/Duo';
  return (
    <span class="riot-accounts__rank">
      <img src={RiotAccounts.emblemUrl(shown)} alt="" width={44} height={44} draggable={false} />
      <span class="riot-accounts__text">
        <span class="riot-accounts__tier">{RiotAccounts.rankLabel(shown)}</span>
        <span class="caption">{shown ? RiotAccounts.rankDetail(shown) : 'No ranked games'}</span>
        {shown && <span class="caption">{queue}</span>}
      </span>
    </span>
  );
}

export const RiotAccountList = component$(() => {
  const account = useAccount();
  const save = useSortRiotAccounts();
  const order = useSignal<string[]>([]);
  const dragged = useSignal<string | null>(null);
  const accounts = useComputed$(() => RiotAccounts.sort(account.value.riotAccounts, order.value));
  const dirty = useComputed$(() => accounts.value.some(({ puuid }, index) => puuid !== account.value.riotAccounts[index].puuid));

  const move = $((from: number, to: number) => {
    order.value = RiotAccounts.move(accounts.value, from, to);
  });

  const dragOver = $((to: number) => {
    const from = accounts.value.findIndex(({ puuid }) => puuid === dragged.value);
    if ( from < 0 || from === to ) { return; }
    order.value = RiotAccounts.move(accounts.value, from, to);
  });

  if ( !accounts.value.length ) {
    return <p class="caption">No summoner linked yet. Use <span class="mono">{RiotAccounts.LINK_COMMAND}</span> on Discord to add one.</p>;
  }

  const isSortable = accounts.value.length > 1;

  return (
    <Form action={save} class="riot-accounts">
      {save.value?.message && <p class="callout callout--danger" role="alert">{save.value.message}</p>}
      <ol class="riot-accounts__list">
        {accounts.value.map((item, index) => {
          const name = item.riotId ?? 'Unknown summoner';
          const url = RiotAccounts.profileUrl(item);
          return (
            <li
              key={item.puuid}
              class={['riot-accounts__row', dragged.value === item.puuid && 'riot-accounts__row--dragged']}
              draggable={isSortable && !save.isRunning}
              preventdefault:dragover
              preventdefault:drop
              onDragStart$={[sync$((event: DragEvent) => event.dataTransfer?.setData('text/plain', '')), $(() => { dragged.value = item.puuid; })]}
              onDragOver$={() => dragOver(index)}
              onDragEnd$={() => (dragged.value = null)}
            >
              <input type="hidden" name="puuids[]" value={item.puuid} />
              <span class="riot-accounts__icon">
                {item.icon !== null && <img src={RiotAccounts.iconUrl(item.icon)} alt="" width={52} height={52} loading="lazy" draggable={false} />}
                {!!item.level && <span class="riot-accounts__level" aria-label={`Level ${item.level}`}>{item.level}</span>}
              </span>
              <span class="riot-accounts__text">
                {url ? <a href={url} class="riot-accounts__name" target="_blank" rel="noopener" draggable={false}>{name}</a> : <span class="riot-accounts__name">{name}</span>}
                <span class="riot-accounts__meta">
                  <span class="caption">{RiotAccounts.regionLabel(item.region)}</span>
                  {item.masteries.map(({ championId, level, points }) => (
                    <img key={championId} class="riot-accounts__champion" src={RiotAccounts.championUrl(championId)} alt="" title={`Mastery ${level} · ${formatCompact(points)} points`} width={22} height={22} loading="lazy" draggable={false} />
                  ))}
                </span>
              </span>
              <RiotAccountRank rank={item.rank} flexRank={item.flexRank} />
              {isSortable && (
                <span class="riot-accounts__moves">
                  <button type="button" class="button button--ghost button--sm" aria-label={`Move ${name} up`} disabled={index === 0 || save.isRunning} onClick$={() => move(index, index - 1)}>
                    <Icon name="chevronUp" />
                  </button>
                  <button type="button" class="button button--ghost button--sm" aria-label={`Move ${name} down`} disabled={index === accounts.value.length - 1 || save.isRunning} onClick$={() => move(index, index + 1)}>
                    <Icon name="chevronDown" />
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {isSortable && <p class="hint">Drag to reorder. Discord commands use the first account by default.</p>}
      <SaveDock dirty={dirty} action={save} onReset$={$(() => { order.value = []; })} label="Save order" />
    </Form>
  );
});

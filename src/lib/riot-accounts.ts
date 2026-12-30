import { count, list, object, text } from './sounds';

export interface RiotRank {
  tier: string;
  lp: number;
}

export interface RiotAccount {
  puuid: string;
  riotId: string | null;
  region: string;
  rank: RiotRank | null;
}

export class RiotAccounts {
  static readonly SITE = 'https://iodid.xyz';
  static readonly LINK_COMMAND = '/summoner link';
  static readonly UNRANKED = 'UNRANKED';
  static readonly APEX_TIERS = ['MASTER', 'GRANDMASTER', 'CHALLENGER'];
  static readonly REGION_LABELS: Record<string, string> = { EUN1: 'EUNE', LA1: 'LAN', LA2: 'LAS', OC1: 'OCE' };

  static parse(value: unknown): RiotAccount | null {
    const account = object(value);
    const puuid = text(account?.puuid);
    const region = text(account?.region);
    if ( !account || !puuid || !region ) { return null; }
    const rank = object(account.rank);
    const tier = text(rank?.tier);
    return { puuid, riotId: text(account.riotId) || null, region, rank: tier && tier !== RiotAccounts.UNRANKED ? { tier, lp: count(rank?.lp) } : null };
  }

  static parseList(value: unknown) {
    return list(value, RiotAccounts.parse);
  }

  static readPuuids(value: unknown) {
    const values = Array.isArray(value) ? value : [value];
    const puuids = values.filter((item): item is string => typeof item === 'string' && item.trim() !== '');
    return [...new Set(puuids)];
  }

  static regionLabel(region: string) {
    return RiotAccounts.REGION_LABELS[region] ?? region.replace(/\d+$/, '');
  }

  static rankLabel(rank: RiotRank | null) {
    if ( !rank ) { return 'Unranked'; }
    const [tier, division] = rank.tier.split('_');
    const name = tier.charAt(0) + tier.slice(1).toLowerCase();
    const isApex = RiotAccounts.APEX_TIERS.includes(tier);
    return `${name}${division && !isApex ? ` ${division}` : ''} · ${rank.lp} LP`;
  }

  static profileUrl({ riotId, region }: RiotAccount) {
    const separator = riotId?.lastIndexOf('#') ?? -1;
    if ( !riotId || separator < 1 || separator === riotId.length - 1 ) { return null; }
    const [name, tag] = [riotId.slice(0, separator), riotId.slice(separator + 1)].map((part) => encodeURIComponent(part).replaceAll('-', '%2D'));
    return `${RiotAccounts.SITE}/${region.toLowerCase()}/summoners/${name}-${tag}`;
  }

  static sort(accounts: RiotAccount[], puuids: string[]) {
    const position = (account: RiotAccount) => {
      const index = puuids.indexOf(account.puuid);
      return index < 0 ? puuids.length : index;
    };
    return [...accounts].sort((first, second) => position(first) - position(second));
  }

  static move(accounts: RiotAccount[], from: number, to: number) {
    const puuids = accounts.map((account) => account.puuid);
    const [moved] = puuids.splice(from, 1);
    puuids.splice(to, 0, moved);
    return puuids;
  }
}

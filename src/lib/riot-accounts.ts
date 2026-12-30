import { count, list, number, object, text } from './sounds';

export interface RiotRank {
  tier: string;
  lp: number;
  wins: number;
  losses: number;
}

export interface RiotMastery {
  championId: number;
  level: number;
  points: number;
}

export interface RiotAccount {
  puuid: string;
  riotId: string | null;
  region: string;
  level: number | null;
  icon: number | null;
  rank: RiotRank | null;
  flexRank: RiotRank | null;
  masteries: RiotMastery[];
}

export class RiotAccounts {
  static readonly SITE = 'https://iodid.xyz';
  static readonly ASSETS = 'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1';
  static readonly LINK_COMMAND = '/summoner link';
  static readonly CHANGED = 'Your linked accounts have changed. Check the list and try again.';
  static readonly NOT_SAVED = 'The order was not saved. Please try again.';
  static readonly UNRANKED = 'UNRANKED';
  static readonly APEX_TIERS = ['MASTER', 'GRANDMASTER', 'CHALLENGER'];
  static readonly REGION_LABELS: Record<string, string> = { EUN1: 'EUNE', LA1: 'LAN', LA2: 'LAS', OC1: 'OCE' };

  static parse(value: unknown): RiotAccount | null {
    const account = object(value);
    const puuid = text(account?.puuid);
    const region = text(account?.region);
    if ( !account || !puuid || !region ) { return null; }
    return {
      puuid,
      riotId: text(account.riotId) || null,
      region,
      level: number(account.level),
      icon: number(account.icon),
      rank: RiotAccounts.parseRank(account.rank),
      flexRank: RiotAccounts.parseRank(account.flexRank),
      masteries: list(account.masteries, RiotAccounts.parseMastery) ?? [],
    };
  }

  static parseRank(value: unknown): RiotRank | null {
    const rank = object(value);
    const tier = text(rank?.tier);
    if ( !rank || !tier || tier === RiotAccounts.UNRANKED ) { return null; }
    return { tier, lp: count(rank.lp), wins: count(rank.wins), losses: count(rank.losses) };
  }

  static parseMastery(value: unknown): RiotMastery | null {
    const mastery = object(value);
    const championId = number(mastery?.championId);
    if ( !mastery || championId === null ) { return null; }
    return { championId, level: count(mastery.level), points: count(mastery.points) };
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
    return division && !isApex ? `${name} ${division}` : name;
  }

  static rankDetail({ lp, wins, losses }: RiotRank) {
    const games = wins + losses;
    return games ? `${lp} LP · ${Math.round((wins * 100) / games)}% WR` : `${lp} LP`;
  }

  static emblemUrl(rank: RiotRank | null) {
    return `/ranks/${rank ? rank.tier.split('_')[0].toLowerCase() : 'unranked'}.png`;
  }

  static iconUrl(icon: number) {
    return `${RiotAccounts.ASSETS}/profile-icons/${icon}.jpg`;
  }

  static championUrl(championId: number) {
    return `${RiotAccounts.ASSETS}/champion-icons/${championId}.png`;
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

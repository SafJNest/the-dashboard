const segment = (id: string) => encodeURIComponent(id);

export const ENDPOINTS = {
  me: '/me',
  meSettings: '/me/settings',
  meRiotOrder: '/me/lol/account/order',
  guild: (guildId: string) => `/guilds/${segment(guildId)}`,
  guildSettings: (guildId: string) => `/guilds/${segment(guildId)}/settings`,
  twitchLookup: (guildId: string) => `/guilds/${segment(guildId)}/alerts/twitch/lookup`,
  guildSounds: (guildId: string) => `/guilds/${segment(guildId)}/sounds`,
  guildSoundAnalytics: (guildId: string) => `/guilds/${segment(guildId)}/sounds/analytics`,
  guildSoundboards: (guildId: string) => `/guilds/${segment(guildId)}/soundboards`,
  guildSoundboard: (guildId: string, boardId: string) => `/guilds/${segment(guildId)}/soundboards/${segment(boardId)}`,
  mySounds: '/sounds/me',
  mySoundAnalytics: '/sounds/me/analytics',
  sound: (soundId: string) => `/sounds/${segment(soundId)}`,
  soundAnalytics: (soundId: string) => `/sounds/${segment(soundId)}/analytics`,
  soundVote: (soundId: string) => `/sounds/${segment(soundId)}/vote`,
  soundImage: (soundId: string) => `/sounds/${segment(soundId)}/image`,
  soundComments: (soundId: string) => `/sounds/${segment(soundId)}/comments`,
  soundComment: (soundId: string, commentId: string) => `/sounds/${segment(soundId)}/comments/${segment(commentId)}`,
  soundCommentVote: (soundId: string, commentId: string) => `/sounds/${segment(soundId)}/comments/${segment(commentId)}/vote`,
  mySoundboards: '/me/soundboards',
  soundboard: (boardId: string) => `/soundboards/${segment(boardId)}`,
  soundboardSound: (boardId: string, soundId: string) => `/soundboards/${segment(boardId)}/sounds/${segment(soundId)}`,
  soundboardThumbnail: (boardId: string) => `/soundboards/${segment(boardId)}/thumbnail`,
  soundboardVote: (boardId: string) => `/soundboards/${segment(boardId)}/vote`,
  soundboardComments: (boardId: string) => `/soundboards/${segment(boardId)}/comments`,
  soundboardComment: (boardId: string, commentId: string) => `/soundboards/${segment(boardId)}/comments/${segment(commentId)}`,
  soundboardCommentVote: (boardId: string, commentId: string) => `/soundboards/${segment(boardId)}/comments/${segment(commentId)}/vote`,
  publicExplore: '/public/sounds/explore',
  publicSounds: '/public/sounds',
  publicSuggestions: '/public/sounds/suggestions',
  publicSound: (soundId: string) => `/public/sounds/${segment(soundId)}`,
  publicComments: (soundId: string) => `/public/sounds/${segment(soundId)}/comments`,
  publicPlays: (soundId: string) => `/public/sounds/${segment(soundId)}/plays`,
  publicUser: (userId: string) => `/public/users/${segment(userId)}`,
  publicSoundboards: '/public/soundboards',
  publicSoundboard: (boardId: string) => `/public/soundboards/${segment(boardId)}`,
  publicSoundboardComments: (boardId: string) => `/public/soundboards/${segment(boardId)}/comments`,
} as const;

export type QueryValue = string | number | null | undefined;

export function withQuery(path: string, query: Record<string, QueryValue>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== null && value !== undefined && value !== '') params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

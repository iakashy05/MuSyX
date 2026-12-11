export type RootTabType = 'myMusyx' | 'downloads';
export type CollectionRoute = 'favorites' | 'playlists' | 'recent';
export type PlaylistSelection = { kind: 'playlist' | 'folder'; id: string };

export type AppRoute =
  | { screen: RootTabType | 'favorites' | 'recent' }
  | { screen: 'playlists'; selection: PlaylistSelection | null };

export function parentRoute(route: AppRoute): AppRoute | null {
  if (route.screen === 'myMusyx') return null;
  if (route.screen === 'playlists' && route.selection) {
    return { screen: 'playlists', selection: null };
  }
  return { screen: 'myMusyx' };
}

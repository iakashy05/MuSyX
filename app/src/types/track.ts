export interface Track {
  id: string;
  uri: string;
  filename: string;
  title: string;
  artist: string;
  album?: string;
  albumId?: string;
  albumArtist?: string;
  discNumber?: number;
  trackNumber?: number;
  folderPath?: string;
  artworkUri?: string;
  folder?: string;
  duration: number; // in seconds
  creationTime?: number;
  modificationTime?: number;
  extension: string;
  isFavorite?: boolean;
}

export type TrackSortOption = 'title' | 'artist' | 'duration' | 'dateAdded';
export type SortDirection = 'asc' | 'desc';

export interface PlaybackSession {
  track: Track;
  queue: Track[];
  queueIndex: number;
  position: number;
  repeatMode: 'off' | 'all' | 'one';
  isShuffle: boolean;
  savedAt: number;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface LibrarySettings {
  sortOption: TrackSortOption;
  sortDirection: SortDirection;
  excludedFolders: string[];
  hideShortClips?: boolean;
}

export type TrackMetadata = Pick<Track, "title" | "artist" | "album">;

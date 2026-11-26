import type { Track } from '../types/track';

function normalized(value: string) {
  let decoded = value;
  try { decoded = decodeURIComponent(value); } catch { /* Keep literal file paths. */ }
  return decoded.replace(/^file:\/\//i, '').replaceAll('\\', '/').replace(/^(?:\.\/)+/, '').toLowerCase();
}

function trackPath(track: Track) {
  const split = track.folderPath?.indexOf('/') ?? -1;
  if (split === -1 || !track.folderPath) return track.uri;
  const volume = track.folderPath.slice(0, split);
  const folder = track.folderPath.slice(split + 1);
  const path = folder.startsWith('/') ? folder : volume === 'external_primary'
    ? '/storage/emulated/0/' + folder : '/storage/' + volume + '/' + folder;
  return path.replace(/\/$/, '') + '/' + track.filename;
}

export function importPlaylist(contents: string, tracks: Track[]) {
  const exact = new Map<string, Track | null>();
  const filenames = new Map<string, Track | null>();
  function index(map: Map<string, Track | null>, key: string, track: Track) {
    if (!map.has(key)) map.set(key, track);
    else if (map.get(key)?.id !== track.id) map.set(key, null);
  }
  for (const track of tracks) {
    index(exact, normalized(track.uri), track);
    index(exact, normalized(trackPath(track)), track);
    if (track.folderPath?.includes('/')) {
      index(exact, normalized(track.folderPath.slice(track.folderPath.indexOf('/') + 1) + '/' + track.filename), track);
    }
    index(filenames, track.filename.toLowerCase(), track);
  }

  const ids = new Set<string>();
  let unmatched = 0;
  for (const line of contents.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const path = normalized(line.trim());
    if (!path || path.startsWith('#')) continue;
    if (/^[a-z]+:\/\//.test(path) && !path.startsWith('content://')) {
      unmatched++;
      continue;
    }
    const track = exact.get(path) ?? filenames.get(path.slice(path.lastIndexOf('/') + 1));
    if (track) ids.add(track.id);
    else unmatched++;
  }
  return { ids: [...ids], unmatched };
}

export function exportPlaylist(tracks: Track[]) {
  const singleLine = (text: string) => text.replace(/[\r\n]/g, ' ');
  return ['#EXTM3U', ...tracks.flatMap((track) => [
    '#EXTINF:' + Math.round(track.duration || 0) + ',' + singleLine(track.artist + ' - ' + track.title),
    singleLine(trackPath(track)),
  ]), ''].join('\n');
}

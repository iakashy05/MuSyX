/**
 * Formats seconds into a human-readable duration string (e.g. 3:45 or 1:04:20).
 */
export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds || isNaN(seconds) || seconds <= 0) {
    return '0:00';
  }

  const totalSeconds = Math.floor(seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const remainingSeconds = totalSeconds % 60;

  const paddedSeconds = remainingSeconds.toString().padStart(2, '0');

  if (hours > 0) {
    const paddedMinutes = minutes.toString().padStart(2, '0');
    return `${hours}:${paddedMinutes}:${paddedSeconds}`;
  }

  return `${minutes}:${paddedSeconds}`;
}

/**
 * Extracts clean title, artist, and extension from a media file name.
 * e.g. "01. Bohemian Rhapsody - Queen.mp3" -> { title: "Bohemian Rhapsody", artist: "Queen", extension: "mp3" }
 */
export function parseTrackName(filename: string): {
  title: string;
  artist: string;
  extension: string;
} {
  if (!filename) {
    return { title: 'Unknown Track', artist: 'Unknown Artist', extension: '' };
  }

  const lastDotIndex = filename.lastIndexOf('.');
  const extension = lastDotIndex !== -1 ? filename.slice(lastDotIndex + 1).toLowerCase() : '';
  let baseName = lastDotIndex !== -1 ? filename.slice(0, lastDotIndex) : filename;

  // Remove common track number prefixes like "01. ", "01 - ", "1. ", "1 - "
  baseName = baseName.replace(/^\s*\d+[\s._-]+/, '').trim();

  // Try splitting by common separator " - " or " – "
  const splitSeparators = [' - ', ' – ', ' — '];
  for (const sep of splitSeparators) {
    if (baseName.includes(sep)) {
      const parts = baseName.split(sep);
      if (parts.length >= 2) {
        const first = parts[0].trim();
        const second = parts.slice(1).join(' - ').trim();
        // Downloader creates "songName - artistsName", so first is title, second is artist
        return {
          title: first || 'Unknown Track',
          artist: second || 'Unknown Artist',
          extension,
        };
      }
    }
  }

  return {
    title: baseName.trim() || 'Unknown Track',
    artist: 'Unknown Artist',
    extension,
  };
}

import { useEffect, useState, useSyncExternalStore } from 'react';
import { artworkService } from './artworkService';
import type { Track } from '@/shared/track';

export function useTrackArtwork(track: Track | null) {
  const revision = useSyncExternalStore(artworkService.subscribe, artworkService.revision);
  const [local, setLocal] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const uri = track?.uri;
  const modified = track?.modificationTime;
  const provided = track?.artworkUri;

  useEffect(() => {
    let active = true;
    setLocal(null);
    setFailed(false);
    if (uri && !provided) {
      artworkService.getArtwork(uri, modified).then((result) => {
        if (active) setLocal(result);
      });
    }
    return () => { active = false; };
  }, [uri, modified, provided, revision]);

  return { artwork: failed ? null : provided || local, onArtworkError: () => setFailed(true) };
}

import { useEffect, useState, useSyncExternalStore } from 'react';
import { artworkService } from './artworkService';
import type { Track } from '@/shared/track';

export function useTrackArtwork(track: Track | null, priority = false) {
  const revision = useSyncExternalStore(artworkService.subscribe, artworkService.revision);
  const uri = track?.uri;
  const modified = track?.modificationTime ?? 0;
  const provided = track?.artworkUri;
  const [result, setResult] = useState<{ uri: string; modified: number; revision: number; path: string | null }>();
  const [failures, setFailures] = useState(0);

  useEffect(() => {
    setFailures(0);
  }, [uri, modified, provided, revision]);

  useEffect(() => {
    if (!uri || provided || failures > 1) {
      setResult(undefined);
      return;
    }
    return artworkService.request(uri, modified, path => {
      setResult({ uri, modified, revision, path });
    }, priority);
  }, [uri, modified, provided, revision, failures, priority]);

  const local = result && result.uri === uri && result.modified === modified && result.revision === revision
    ? result.path : null;
  const onArtworkError = () => {
    // A remembered file can be evicted by Android or the disk cache. Retry once.
    if (uri && !provided) artworkService.evict(uri, modified);
    setResult(undefined);
    setFailures(previous => previous + 1);
  };
  return { artwork: provided ? (failures ? null : provided) : local, onArtworkError };
}

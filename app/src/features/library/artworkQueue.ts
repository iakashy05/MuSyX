type Listener = (path: string | null) => void;
type Job = {
  uri: string;
  modified: number;
  listeners: Set<Listener>;
};

export function createArtworkQueue(
  load: (uri: string, modified: number) => Promise<string | null>,
  capacity = 128,
) {
  // Store local paths only. Android's image loader owns the decoded bitmaps.
  const paths = new Map<string, string>();
  const waiting = new Map<string, Job>();
  const player = new Set<string>();
  const running = new Map<string, Job>();
  let paused = false;

  function pump() {
    // Leave the single native worker available for notification artwork.
    while (!paused && running.size < 3 && waiting.size) {
      const key = player.values().next().value ?? waiting.keys().next().value!;
      const job = waiting.get(key)!;
      player.delete(key);
      waiting.delete(key);
      running.set(key, job);
      void load(job.uri, job.modified).catch(() => null).then(path => {
        if (running.get(key) !== job) return;
        running.delete(key);
        if (path) {
          paths.set(key, path);
          if (paths.size > capacity) paths.delete(paths.keys().next().value!);
        }
        job.listeners.forEach(listener => listener(path));
        pump();
      });
    }
  }

  return {
    request(uri: string, modified: number, listener: Listener, priority = false) {
      const key = JSON.stringify([uri, modified]);
      const cached = paths.get(key);
      if (cached) {
        paths.delete(key);
        paths.set(key, cached);
        listener(cached);
        return;
      }
      const job = running.get(key) ?? waiting.get(key) ?? { uri, modified, listeners: new Set<Listener>() };
      job.listeners.add(listener);
      if (!running.has(key)) {
        waiting.set(key, job);
        if (priority) player.add(key);
      }
      pump();
      return () => {
        job.listeners.delete(listener);
        if (!job.listeners.size && waiting.get(key) === job) {
          waiting.delete(key);
          player.delete(key);
        }
      };
    },
    evict(uri: string, modified: number) {
      paths.delete(JSON.stringify([uri, modified]));
    },
    pause(value: boolean) {
      paused = value;
      if (!paused) pump();
    },
    clear() {
      paths.clear();
      player.clear();
      waiting.clear();
      running.clear();
    },
  };
}

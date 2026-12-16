// Keep one trailing read when native player events arrive during an in-flight read.
export function coalesceReads(read: () => Promise<void>) {
  let pending: Promise<void> | undefined;
  let again = false;
  return () => {
    if (pending) {
      again = true;
      return pending;
    }
    pending = (async () => {
      try {
        do {
          again = false;
          await read();
        } while (again);
      } finally {
        pending = undefined;
      }
    })();
    return pending;
  };
}

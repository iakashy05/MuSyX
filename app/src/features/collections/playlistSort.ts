export function sortPlaylistRows<T extends { name: string; pinned: boolean }>(rows: T[], direction: 'asc' | 'desc'): T[] {
  const multiplier = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => Number(b.pinned) - Number(a.pinned)
    || multiplier * a.name.localeCompare(b.name));
}

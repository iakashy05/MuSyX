import { Repeat, Repeat1, Shuffle } from 'lucide-react-native';
import type { PlaybackMode } from './PlayerContext';

export const playbackModes = {
  loop: { Icon: Repeat, label: 'Repeat all' },
  one: { Icon: Repeat1, label: 'Repeat one' },
  shuffle: { Icon: Shuffle, label: 'Shuffle' },
} satisfies Record<PlaybackMode, { Icon: typeof Repeat; label: string }>;

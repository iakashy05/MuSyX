import Repeat from 'lucide-react-native/icons/repeat';
import Repeat1 from 'lucide-react-native/icons/repeat-1';
import Shuffle from 'lucide-react-native/icons/shuffle';
import type { PlaybackMode } from './PlayerContext';

export const playbackModes = {
  loop: { Icon: Repeat, label: 'Repeat all' },
  one: { Icon: Repeat1, label: 'Repeat one' },
  shuffle: { Icon: Shuffle, label: 'Shuffle' },
} satisfies Record<PlaybackMode, { Icon: typeof Repeat; label: string }>;

import FolderPlus from 'lucide-react-native/icons/folder-plus';
import Heart from 'lucide-react-native/icons/heart';
import Info from 'lucide-react-native/icons/info';
import ListPlus from 'lucide-react-native/icons/list-plus';
import SkipForward from 'lucide-react-native/icons/skip-forward';
import Trash2 from 'lucide-react-native/icons/trash';
import ArrowUp from 'lucide-react-native/icons/arrow-up';
import ArrowDown from 'lucide-react-native/icons/arrow-down';
import LocateFixed from 'lucide-react-native/icons/locate-fixed';
import { ActionSheet, SheetAction } from '@/shared/ui/ActionSheet';
import { Track } from '@/shared/track';
import { useFavorites } from '@/features/collections/FavoritesContext';
import { usePlayer } from '@/features/playback/PlayerContext';

export interface TrackActionOptions {
  nowPlaying?: boolean;
  onGoToSong?: () => void;
  onRemoveFromPlaylist?: () => void;
  onRemoveFromQueue?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

interface TrackActionModalProps {
  visible: boolean;
  track: Track | null;
  options?: TrackActionOptions;
  onClose: () => void;
  onOpenAddToPlaylist: (track: Track) => void;
  onOpenDetails: (track: Track) => void;
}

export function TrackActionModal({
  visible, track, options, onClose, onOpenAddToPlaylist, onOpenDetails,
}: TrackActionModalProps) {
  const { playNext, addToQueue } = usePlayer();
  const { isFavorite, toggleFavorite } = useFavorites();

  if (!visible || !track) return null;

  const actions: SheetAction[] = [];
  if (options?.onGoToSong) {
    actions.push({ label: 'Go to current song', icon: LocateFixed, onPress: options.onGoToSong });
  }
  if (!options?.nowPlaying) {
    actions.push(
      { label: 'Play next', icon: SkipForward, onPress: () => { void playNext(track); } },
      { label: 'Add to queue', icon: ListPlus, onPress: () => { void addToQueue(track); } },
    );
  }
  actions.push(
    { label: 'Add to playlist', icon: FolderPlus, onPress: () => onOpenAddToPlaylist(track) },
    { label: isFavorite(track.id) ? 'Remove from favourites' : 'Add to favourites',
      icon: Heart, onPress: () => { void toggleFavorite(track.id, true); } },
    { label: 'Song details', icon: Info, onPress: () => onOpenDetails(track) },
  );
  if (options?.onMoveUp) actions.push({ label: 'Move up', icon: ArrowUp, onPress: options.onMoveUp });
  if (options?.onMoveDown) actions.push({ label: 'Move down', icon: ArrowDown, onPress: options.onMoveDown });
  if (options?.onRemoveFromPlaylist) actions.push({
    label: 'Remove from playlist', icon: Trash2, onPress: options.onRemoveFromPlaylist, destructive: true,
  });
  if (options?.onRemoveFromQueue) actions.push({
    label: 'Remove from queue', icon: Trash2, onPress: options.onRemoveFromQueue, destructive: true,
  });

  return <ActionSheet title={track.title} actions={actions} onClose={onClose} />;
}

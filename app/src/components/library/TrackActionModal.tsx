import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Image,
  ScrollView,
  Platform,
  ToastAndroid,
} from 'react-native';
import {
  ListPlus,
  FolderPlus,
  Heart,
  Info,
  Trash2,
  Music,
  X,
} from 'lucide-react-native';
import { ModalSheet, IconButton } from '@/components/ui';
import { Track } from '@/types';
import { useFavorites, usePlayer } from '@/hooks';
import { useTrackArtwork } from '@/hooks/useTrackArtwork';
import { theme } from '@/theme';

export interface TrackActionOptions {
  onRemoveFromPlaylist?: () => void;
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
  visible,
  track,
  options,
  onClose,
  onOpenAddToPlaylist,
  onOpenDetails,
}: TrackActionModalProps) {
  const { playNext, addToQueue } = usePlayer();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { artwork: artworkUri, onArtworkError } = useTrackArtwork(visible ? track : null);

  if (!track) return null;

  const isFav = isFavorite(track.id);
  const showArtwork = !!artworkUri;

  const handlePlayNext = async () => {
    onClose();
    await playNext(track);
  };

  const handleToggleFavorite = async () => {
    await toggleFavorite(track.id);
    if (Platform.OS === 'android') {
      ToastAndroid.show(
        isFav ? 'Removed from Favorites' : 'Added to Favorites',
        ToastAndroid.SHORT
      );
    }
    onClose();
  };

  const handleAddToPlaylist = () => {
    onClose();
    onOpenAddToPlaylist(track);
  };

  const handleDetails = () => {
    onClose();
    onOpenDetails(track);
  };

  const handleRemoveFromPlaylist = () => {
    onClose();
    options?.onRemoveFromPlaylist?.();
  };

  return (
    <ModalSheet visible={visible} onClose={onClose} showHandle={true} showCloseButton={false}>
      {/* Track Summary Header */}
      <View style={styles.trackHeader}>
        <View style={styles.artworkContainer}>
          {showArtwork ? (
            <Image
              source={{ uri: artworkUri! }}
              style={styles.artworkImage}
              resizeMode="cover"
              onError={onArtworkError}
            />
          ) : (
            <Music size={22} color={theme.colors.textMuted} />
          )}
        </View>

        <View style={styles.trackInfo}>
          <Text style={styles.trackTitle} numberOfLines={1}>
            {track.title}
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.trackArtist} numberOfLines={1}>
              {track.artist}
            </Text>
          </View>
        </View>

        <IconButton
          icon={<X size={20} color={theme.colors.textSecondary} />}
          onPress={onClose}
          size="sm"
          accessibilityLabel="Close sheet"
        />
      </View>

      <View style={styles.divider} />

      {/* Action Items List */}
      <ScrollView style={styles.actionsList} bounces={false}>
        {/* 1. Play Next */}
        <Pressable
          style={({ pressed }) => [styles.actionItem, pressed && styles.actionItemPressed]}
          onPress={handlePlayNext}
        >
          <View style={[styles.actionIconBox, styles.blueIconBox]}>
            <ListPlus size={20} color={theme.colors.primary} />
          </View>
          <View style={styles.actionTextContainer}>
            <Text style={styles.actionTitle}>Play Next</Text>
            <Text style={styles.actionSubtitle}>Play immediately after current song</Text>
          </View>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.actionItem, pressed && styles.actionItemPressed]}
          onPress={() => { onClose(); void addToQueue(track); }}
          accessibilityRole="button"
        >
          <View style={[styles.actionIconBox, styles.blueIconBox]}>
            <ListPlus size={20} color={theme.colors.primary} />
          </View>
          <View style={styles.actionTextContainer}>
            <Text style={styles.actionTitle}>Add to Queue</Text>
            <Text style={styles.actionSubtitle}>Append to upcoming songs</Text>
          </View>
        </Pressable>

        {/* Add to Playlist */}
        <Pressable
          style={({ pressed }) => [styles.actionItem, pressed && styles.actionItemPressed]}
          onPress={handleAddToPlaylist}
        >
          <View style={[styles.actionIconBox, styles.blueIconBox]}>
            <FolderPlus size={20} color={theme.colors.primary} />
          </View>
          <View style={styles.actionTextContainer}>
            <Text style={styles.actionTitle}>Add to Playlist...</Text>
            <Text style={styles.actionSubtitle}>Save to custom offline playlist</Text>
          </View>
        </Pressable>

        {/* 3. Favorite / Unfavorite */}
        <Pressable
          style={({ pressed }) => [styles.actionItem, pressed && styles.actionItemPressed]}
          onPress={handleToggleFavorite}
        >
          <View
            style={[
              styles.actionIconBox,
              isFav ? styles.favIconBoxActive : styles.favIconBox,
            ]}
          >
            <Heart
              size={20}
              color={isFav ? theme.colors.primary : theme.colors.textSecondary}
              fill={isFav ? theme.colors.primary : 'transparent'}
            />
          </View>
          <View style={styles.actionTextContainer}>
            <Text style={styles.actionTitle}>
              {isFav ? 'Remove from Favorites' : 'Add to Favorites'}
            </Text>
            <Text style={styles.actionSubtitle}>
              {isFav ? 'Remove from your loved songs' : 'Add to your loved songs collection'}
            </Text>
          </View>
        </Pressable>

        {/* 4. Remove from Playlist (contextual) */}
        {options?.onRemoveFromPlaylist && (
          <Pressable
            style={({ pressed }) => [styles.actionItem, pressed && styles.actionItemPressed]}
            onPress={handleRemoveFromPlaylist}
          >
            <View style={[styles.actionIconBox, styles.dangerIconBox]}>
              <Trash2 size={20} color="#ef4444" />
            </View>
            <View style={styles.actionTextContainer}>
              <Text style={[styles.actionTitle, styles.dangerText]}>
                Remove from this Playlist
              </Text>
              <Text style={styles.actionSubtitle}>Remove track from this collection</Text>
            </View>
          </Pressable>
        )}

        {/* 5. Song Details */}
        <Pressable
          style={({ pressed }) => [styles.actionItem, pressed && styles.actionItemPressed]}
          onPress={handleDetails}
        >
          <View style={[styles.actionIconBox, styles.neutralIconBox]}>
            <Info size={20} color={theme.colors.textSecondary} />
          </View>
          <View style={styles.actionTextContainer}>
            <Text style={styles.actionTitle}>Song Details</Text>
            <Text style={styles.actionSubtitle}>View file path, format, and metadata</Text>
          </View>
        </Pressable>
      </ScrollView>
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  trackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 14,
    gap: 12,
  },
  artworkContainer: {
    width: 48,
    height: 48,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  artworkImage: {
    width: '100%',
    height: '100%',
  },
  trackInfo: {
    flex: 1,
  },
  trackTitle: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 3,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trackArtist: {
    color: theme.colors.textSecondary,
    fontSize: 13,
    flexShrink: 1,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginBottom: 6,
  },
  actionsList: {
    paddingHorizontal: 12,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: theme.borderRadius.md,
    gap: 14,
  },
  actionItemPressed: {
    backgroundColor: theme.colors.surfaceSubtle,
  },
  actionIconBox: {
    width: 40,
    height: 40,
    borderRadius: theme.borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  blueIconBox: {
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.25)',
  },
  favIconBox: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  favIconBoxActive: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.3)',
  },
  dangerIconBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.25)',
  },
  neutralIconBox: {
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  actionTextContainer: {
    flex: 1,
  },
  actionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  dangerText: {
    color: '#ef4444',
  },
  actionSubtitle: {
    color: theme.colors.textMuted,
    fontSize: 12,
  },
});

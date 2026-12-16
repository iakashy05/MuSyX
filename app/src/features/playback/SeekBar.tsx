import { useEffect, useState, type RefObject } from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { usePlaybackProgress } from './PlayerContext';
import { Slider } from '@/shared/ui/Slider';
import { formatDuration } from '@/shared/formatters';
import { theme } from '@/shared/theme';

export function SeekBar({ active, currentEntryId, trackDuration, ignoreSeek, cancelScrub, seekTo }: {
  active: boolean;
  currentEntryId?: string;
  trackDuration: number;
  ignoreSeek: RefObject<boolean>;
  cancelScrub: RefObject<(() => void) | null>;
  seekTo: (seconds: number) => Promise<void>;
}) {
  const [scrubValue, setScrubValue] = useState<number | null>(null);
  useEffect(() => {
    cancelScrub.current = () => setScrubValue(null);
    return () => { cancelScrub.current = null; };
  }, [cancelScrub]);
  useEffect(() => { setScrubValue(null); }, [currentEntryId, active]);
  const progress = usePlaybackProgress(active);
  const position = progress.entryId === currentEntryId ? progress.position : 0;
  const duration = progress.entryId === currentEntryId ? progress.duration : 0;

  const effectiveDuration = duration > 0 ? duration : trackDuration;
  const currentDisplayPosition = scrubValue ?? Math.min(position, effectiveDuration || position);

  const handleValueChange = (val: number) => {
    if (ignoreSeek.current) return;
    setScrubValue(val);
  };

  const handleSlidingComplete = async (val: number) => {
    setScrubValue(null);
    if (ignoreSeek.current) return;
    await seekTo(val);
  };

  return (
    <View style={styles.seekerSection}>
      <Slider
        value={Math.max(0, Math.min(currentDisplayPosition, effectiveDuration))}
        minimumValue={0}
        maximumValue={effectiveDuration > 0 ? effectiveDuration : 1}
        step={1}
        onValueChange={handleValueChange}
        onSlidingComplete={handleSlidingComplete}
      />
      <View style={styles.timeRow}>
        <Text style={styles.timeText}>{formatDuration(currentDisplayPosition)}</Text>
        <Text style={styles.timeText}>{formatDuration(effectiveDuration)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  seekerSection: {
    marginTop: 2,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginTop: -4,
  },
  timeText: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
});

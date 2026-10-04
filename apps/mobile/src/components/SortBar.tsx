import React from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView } from 'react-native';
import { ArrowUp, ArrowDown } from 'lucide-react-native';
import { TrackSortOption, SortDirection } from '../types/track';
import { theme } from '../theme';

interface SortBarProps {
  currentSort: TrackSortOption;
  sortDirection: SortDirection;
  onSelectSort: (option: TrackSortOption) => void;
  onToggleDirection: () => void;
}

const SORT_OPTIONS: { id: TrackSortOption; label: string }[] = [
  { id: 'title', label: 'Title' },
  { id: 'artist', label: 'Artist' },
  { id: 'duration', label: 'Duration' },
  { id: 'dateAdded', label: 'Recent' },
];

export function SortBar({
  currentSort,
  sortDirection,
  onSelectSort,
  onToggleDirection,
}: SortBarProps) {
  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Text style={styles.label}>Sort:</Text>
        {SORT_OPTIONS.map((opt) => {
          const isActive = currentSort === opt.id;
          return (
            <Pressable
              key={opt.id}
              style={({ pressed }) => [
                styles.chip,
                isActive && styles.activeChip,
                pressed && styles.pressedChip,
              ]}
              onPress={() => {
                if (isActive) {
                  onToggleDirection();
                } else {
                  onSelectSort(opt.id);
                }
              }}
              accessibilityRole="button"
            >
              <Text style={[styles.chipText, isActive && styles.activeChipText]}>
                {opt.label}
              </Text>
              {isActive && (
                <View style={styles.arrowIcon}>
                  {sortDirection === 'asc' ? (
                    <ArrowUp size={12} color={theme.colors.primaryText} />
                  ) : (
                    <ArrowDown size={12} color={theme.colors.primaryText} />
                  )}
                </View>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 6,
  },
  scrollContent: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    color: theme.colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
    marginRight: 4,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  activeChip: {
    backgroundColor: theme.colors.primaryMuted,
    borderColor: theme.colors.primary,
  },
  pressedChip: {
    opacity: 0.8,
  },
  chipText: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  activeChipText: {
    color: theme.colors.primaryText,
  },
  arrowIcon: {
    marginLeft: 4,
  },
});

import React from 'react';
import { StyleSheet, View, TouchableOpacity, Platform } from 'react-native';
import Headphones from 'lucide-react-native/icons/headphones';
import Download from 'lucide-react-native/icons/download';
import { theme } from '@/shared/theme';

import type { RootTabType } from './routes';

interface TabItemConfig {
  id: RootTabType;
  label: string;
  icon: React.ComponentType<{ size: number; color: string; fill?: string }>;
}

const TABS: TabItemConfig[] = [
  { id: 'myMusyx', label: 'My Music', icon: Headphones },
  { id: 'downloads', label: 'Downloads', icon: Download },
];

interface BottomTabBarProps {
  activeTab: RootTabType;
  onSelectTab: (tab: RootTabType) => void;
}

export function BottomTabBar({ activeTab, onSelectTab }: BottomTabBarProps) {
  return (
    <View style={styles.container}>
      <View style={styles.tabRow}>
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          const iconColor = isActive ? theme.colors.primary : theme.colors.textMuted;

          return (
            <TouchableOpacity
              activeOpacity={0.72}
              key={tab.id}
              style={styles.tabItem}
              onPress={() => onSelectTab(tab.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`${tab.label} tab`}
            >
              <Icon
                size={25}
                color={iconColor}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.colors.background,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
    paddingBottom: Platform.OS === 'ios' ? 16 : 8,
    paddingTop: 8,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 48,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 24,
    borderRadius: theme.borderRadius.full,
  },
});

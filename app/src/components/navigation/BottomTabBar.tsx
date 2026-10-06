import React from 'react';
import { StyleSheet, View, Text, Pressable, Platform } from 'react-native';
import { Home, Disc, Download } from 'lucide-react-native';
import { theme } from '@/theme';

export type RootTabType = 'home' | 'myMusyx' | 'downloads';

interface TabItemConfig {
  id: RootTabType;
  label: string;
  icon: React.ComponentType<{ size: number; color: string; fill?: string }>;
}

const TABS: TabItemConfig[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'myMusyx', label: 'My MuSyX', icon: Disc },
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
            <Pressable
              key={tab.id}
              style={({ pressed }) => [
                styles.tabItem,
                pressed && styles.tabItemPressed,
              ]}
              onPress={() => onSelectTab(tab.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`${tab.label} tab`}
            >
              <View style={styles.iconWrapper}>
                <Icon
                  size={24}
                  color={iconColor}
                  fill={isActive && tab.id === 'home' ? theme.colors.primary : 'transparent'}
                />
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  isActive && styles.tabLabelActive,
                ]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
              {isActive && <View style={styles.activeIndicator} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.colors.surfaceElevated,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
    paddingTop: 8,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 16,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    position: 'relative',
  },
  tabItemPressed: {
    opacity: 0.7,
  },
  iconWrapper: {
    position: 'relative',
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.textMuted,
    letterSpacing: 0.2,
  },
  tabLabelActive: {
    color: theme.colors.primary,
    fontWeight: '800',
  },
  activeIndicator: {
    position: 'absolute',
    top: -8,
    width: 32,
    height: 2.5,
    backgroundColor: theme.colors.primary,
    borderRadius: 1.5,
  },
});

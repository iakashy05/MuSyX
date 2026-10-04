import React from 'react';
import { StyleSheet, View, ViewStyle, StyleProp } from 'react-native';
import CommunitySlider from '@react-native-community/slider';
import { theme } from '../../theme';

export interface SliderProps {
  value: number;
  minimumValue?: number;
  maximumValue?: number;
  step?: number;
  onValueChange?: (value: number) => void;
  onSlidingComplete?: (value: number) => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Slider({
  value,
  minimumValue = 0,
  maximumValue = 100,
  step = 1,
  onValueChange,
  onSlidingComplete,
  disabled = false,
  style,
}: SliderProps) {
  return (
    <View style={[styles.container, style]}>
      <CommunitySlider
        value={value}
        minimumValue={minimumValue}
        maximumValue={maximumValue}
        step={step}
        onValueChange={onValueChange}
        onSlidingComplete={onSlidingComplete}
        disabled={disabled}
        minimumTrackTintColor={theme.colors.primary}
        maximumTrackTintColor="rgba(255, 255, 255, 0.15)"
        thumbTintColor={theme.colors.textPrimary}
        style={styles.slider}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    justifyContent: 'center',
    height: 40,
  },
  slider: {
    width: '100%',
    height: 40,
  },
});

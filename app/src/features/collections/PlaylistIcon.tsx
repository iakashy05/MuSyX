import Svg, { Ellipse, Path, Rect } from 'react-native-svg';

export function PlaylistIcon({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path
        d="M6.5 7V5a3 3 0 0 1 3-3H19a3 3 0 0 1 3 3v9.5a3 3 0 0 1-3 3h-1.5"
        fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round"
      />
      <Rect x={2} y={7} width={15.5} height={15} rx={3}
        fill="none" stroke={color} strokeWidth={1.7} />
      <Path d="M10.5 17v-5.5l3.4-.7"
        fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
      <Ellipse cx={8.9} cy={17.45} rx={2.35} ry={1.75} fill={color} />
    </Svg>
  );
}

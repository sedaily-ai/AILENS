import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

export function CardArt({ index }: { index: number }) {
  return (
    <Svg viewBox="0 0 100 150" fill="none" stroke="currentColor" strokeWidth=".85" width="100%" height="100%" color="#ffe4a4">
      <Rect x="5" y="5" width="90" height="140" rx="5" />
      <Path d="M20 9h60q0 11 11 11v110q-11 0-11 11H20q0-11-11-11V20q11 0 11-11Z" />
      <Path d="M10 10l4 1-3 3zm80 0-4 1 3 3zM10 140l4-1-3-3zm80 0-4-1 3-3Z" fill="currentColor" />
      <Ellipse cx="50" cy="75" rx="35" ry="48" />
      <Ellipse cx="50" cy="75" rx="31" ry="44" strokeDasharray="1 3" />
      <Circle cx="50" cy="75" r="26" opacity=".65" />
      <G fill="currentColor" stroke="none">
        <Path d="M50 12l2 6 9 2-9 2-2 7-2-7-9-2 9-2Zm0 109 2 7 9 2-9 2-2 6-2-6-9-2 9-2Z" />
        <Path d="M27 27l1.3 4 4 1.5-4 1-1.3 5-1-5-4-1 4-1.5zm46 83 1 4 4 1.5-4 1-1 5-1-5-4-1 4-1.5Z"/>
        <Circle cx="72" cy="30" r="1.5"/><Circle cx="27" cy="119" r="1.5"/>
        <Circle cx="50" cy="40" r="2"/><Circle cx="50" cy="110" r="2"/>
      </G>
      {index === 0 && <>
        <Path d="M53 56a19 19 0 1 0 14 27A20 20 0 0 1 53 56Z" fill="currentColor" />
        <Path d="M61 58l2 7 6 2-6 2-2 7-2-7-6-2 6-2Z" fill="currentColor" />
        <Path d="M30 86h39m-32 4h26m-19 4h12" />
      </>}
      {index === 1 && <>
        <Path d="M34 55h32M34 95h32" strokeWidth="3" strokeLinecap="round" />
        <Path d="M37 58q0 11 11 17-11 6-11 17h26q0-11-11-17 11-6 11-17Z" strokeWidth="1.6"/>
        <Path d="M41 63h18l-9 10Zm1 26 8-5 8 5Z" fill="currentColor"/>
        <Path d="M50 72v12" strokeDasharray="2 2" />
      </>}
      {index === 2 && <>
        <Circle cx="50" cy="75" r="11" fill="currentColor" />
        {Array.from({ length: 16 }, (_, i) => (
          <Path key={i} transform={`rotate(${i * 22.5} 50 75)`} d={i % 2 ? 'M50 61V56' : 'M50 61V52'} strokeWidth="1.7"/>
        ))}
      </>}
    </Svg>
  );
}

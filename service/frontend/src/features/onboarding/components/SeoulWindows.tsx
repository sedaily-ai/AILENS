import { memo, useId } from 'react';
import type { Moment } from '../lib/moments';
import s from './SeoulWindows.module.css';

const palettes = {
  walk: ['#508ac5','#ffc7aa','#ffdf99','#54658c','#233857'],
  lunch: ['#408ed2','#92dbf6','#ffefbe','#598db0','#254f74'],
  'commute-home': ['#25245e','#b65989','#ffad65','#63436e','#241d48'],
  bed: ['#080e2b','#263e89','#9f79b7','#343672','#0d1739'],
};

// 네 창이 같은 좌표와 재생 시간을 공유한다. 카드가 떠올라도 창 안의 풍경은 이어진다.
export const SeoulWindows = memo(function SeoulWindows({ moment, index }: { moment: Moment['id']; index: number }) {
  const id = useId();
  const [top,mid,horizon,far,near] = palettes[moment];
  const night = moment === 'bed';
  return (
    <svg className={s.view} style={{ left: `-${index * 100}%` }} viewBox="0 0 640 170" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={top}/><stop offset=".38" stopColor={mid}/><stop offset=".64" stopColor={horizon}/>
          <stop offset=".82" stopColor={far}/><stop offset="1" stopColor={near}/>
        </linearGradient>
        <pattern id={id+'-lights'} width="11" height="9" patternUnits="userSpaceOnUse">
          <path d="M1 2h3m2 4h2" stroke="#ffd799" strokeWidth="1.5" opacity=".8"/>
        </pattern>
        <g id={id+'-car'}>
          <rect width="41" height="9" rx="2" fill="#fff4ce"/>
          <path d="M0 7h41" stroke="#e35354" strokeWidth="1.7"/>
          <path d="M3 3.5h35" stroke="#29426a" strokeWidth="3" strokeDasharray="4 1"/>
          <path d="M7 3.5h25" stroke="#ffbf4e" strokeWidth="2" strokeDasharray="3 7"/>
        </g>
      </defs>
      <rect width="640" height="170" fill={`url(#${id})`}/>
      {Array.from({length:48},(_,i) => <circle key={i} cx={i*83%640} cy={i*29%78} r={i%5 ? .65 : 1.2} fill="#fff9d9" opacity=".76"/>)}
      <g fill="#fff1b7" className={s.sun}>
        {night ? <path d="M593 19a13 13 0 1 0 14 18 15 15 0 0 1-14-18"/> : <circle cx="295" cy="70" r="17"/>}
      </g>
      <path fill="#fff4dd" opacity=".32" d="M0 51l58-5 29 1-45 4zm119 19 76-9 49 3-66 3zm212-32 70-5 57 2-91 5zm127 40 63-7 45 2-74 5zm108-23 74-8v5z"/>
      <path fill={far} d="M0 106 24 85 58 96 116 88 170 104 242 89 287 105 366 89 421 106 480 97 535 86 610 103 640 92V128H0Z"/>
      <g fill={near}>
        <path d="M21 90h13v-4h-5V63h3l2-6H29V44h-2v13h-5l2 6h3v23h-6Z"/>
        <path stroke="#ffcfa0" d="M22 59h12m-6-16v-6"/>
        <circle cx="28" cy="37" r="1.8" fill="#ff8264"/>
        <path d="M598 113q3-51 9-59 6 11 8 59Z"/>
        <path stroke="#ffda99" fill="none" d="M599 105q3-40 8-51 4 8 6 42"/>
      </g>
      {Array.from({length:52},(_,i) => {
        const h = 9 + (i*37%23);
        return <g key={i} transform={`translate(${i*12.5} ${126-h})`}>
          <rect width="12" height={h} fill={near}/>
          <rect width="12" height={h} fill={`url(#${id}-lights)`}/>
        </g>;
      })}
      <path stroke="#ffca7b" d="M0 126H640"/>
      {Array.from({length:80},(_,i) => <path key={i} d={`M${i*97%640} ${128+i*19%40}h${5+i*5%24}`} stroke={i%3 ? '#ffc18e' : '#95c2ff'} opacity=".47"/>)}
      <g fill={near}>
        <rect y="141" width="640" height="5"/>
        {Array.from({length:13},(_,i) => <path key={i} d={`M${i*54-9} 145h18l-6 6v8h-6v-8Z`}/>)}
        <path d="M0 142H640" stroke="#ffb56e" strokeDasharray="3 3"/>
      </g>
      <g className={s.train}>
        {Array.from({length:5},(_,i) => <use key={i} href={`#${id}-car`} x={42*i} y="132"/>)}
        <circle cx="209" cy="137" r="1.7" fill="#fff7bf"/>
      </g>
    </svg>
  );
});

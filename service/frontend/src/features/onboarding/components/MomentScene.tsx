import { useId } from 'react';
import type { MomentId } from '../lib/moments';
import styles from './NewsInterview.module.css';

const skies = {
  walk: ['#82bcde', '#ffefd0'],
  lunch: ['#a8dce1', '#fff6d3'],
  'commute-home': ['#b27fa2', '#ffac83'],
  bed: ['#151e45', '#515994'],
};

function Skyline() {
  return (
    <g fill="currentColor">
      {[42, 51, 35, 28, 47, 39, 26, 50, 34, 43].map((top, i) => (
        <g key={i} transform={`translate(${i * 15} ${top})`}>
          <rect width="14" height="52" />
          <path d="M3 5h3m2 0h3M3 10h3m2 0h3M3 15h3m2 0h3M3 20h3m2 0h3"
            stroke="#fff4d1" strokeWidth="2" opacity=".48" />
        </g>
      ))}
    </g>
  );
}

export function MomentScene({ moment }: { moment: MomentId }) {
  const id = useId();
  const [top, bottom] = skies[moment];
  return (
    <svg aria-hidden="true" width="100%" height="100%" viewBox="0 0 150 118" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={top} />
          <stop offset=".72" stopColor={bottom} />
        </linearGradient>
      </defs>
      <rect width="150" height="118" fill={`url(#${id})`} />
      {moment === 'walk' && (
        <g color="#87a3b7">
          <path d="M0 29h43L0 24M96 20h54V15" fill="white" opacity=".55" />
          <Skyline />
          <path d="M0 82H150V118H0Z" fill="#738699" />
          <path d="M0 79H150" stroke="#dfe4df" strokeWidth="5" />
          <path d="M6 85h11L2 118h-22M34 85h11l-10 33H16M62 85h11l-2 33H52M91 85h11l6 33H89M120 85h11l15 33h-19"
            fill="#f9f2df" opacity=".86" />
          <path d="M17 81V31" stroke="#374f64" strokeWidth="3" />
          <rect x="10" y="23" width="14" height="26" rx="4" fill="#30475b" />
          <circle cx="17" cy="30" r="4" fill="#627382" />
          <circle cx="17" cy="41" r="4" fill="#7ff3bc" />
        </g>
      )}
      {moment === 'lunch' && (
        <g>
          <path d="M0 55Q18 21 46 55T96 48T150 36V78H0" fill="#93bca0" />
          <path d="M0 49q15-13 30 7t60 8q43-27 60-17v32H0" fill="#6da191" />
          <path d="M20 0v77M127 0v77M0 74h150" stroke="#fff8e2" strokeWidth="6" />
          <path d="M0 78h150v40H0" fill="#b77854" />
          <path d="M0 0h19L0 55M150 0h-12l-3 58 15 15" fill="#f2d299" />
          <path d="M115 0v17" stroke="#72514b" strokeWidth="2" />
          <path d="M102 27q13-26 26 0Z" fill="#bf694b" />
          <ellipse cx="115" cy="27" rx="12" ry="2" fill="#fff6ce" />
        </g>
      )}
      {moment === 'commute-home' && (
        <g color="#795778">
          <circle cx="122" cy="46" r="12" fill="#ffe5ae" />
          <g className={styles.passing}>
            <Skyline />
            <g transform="translate(150 0)"><Skyline /></g>
          </g>
          <path fill="#524962" fillRule="evenodd" d="M0 0h150v118H0ZM17 18q-7 0-7 7v44q0 7 7 7h116q7 0 7-7V25q0-7-7-7Z" />
          <path d="M0 9h150M0 78h150M0 102h150" stroke="#d6ac9e" strokeWidth="3" />
          <path d="M0 83h150v16H0" fill="#9e6376" />
          <path d="M6 0v118M144 0v118" stroke="#e5c9b0" strokeWidth="4" />
          <path d="M110 9v14l-6 11h12l-6-11" fill="none" stroke="#ffefcc" strokeWidth="3" strokeLinejoin="round" />
        </g>
      )}
      {moment === 'bed' && (
        <g color="#24294d">
          <Skyline />
          <path d="M0 0h150v118H0ZM37 8v60h102V8Z" fillRule="evenodd" fill="#272746" />
          <path d="M36 9h103v60H36ZM88 9v60" stroke="#68658a" strokeWidth="3" fill="none" />
          <path d="M0 99h150v19H0" fill="#433657" />
          <path d="M6 77h29v23H6" fill="#92615a" />
          <path d="M20 58v18m-7 0h14" stroke="#f2c487" strokeWidth="3" />
          <path d="M8 61l5-17h14l5 17" fill="#ffdd94" className={styles.lamp} />
        </g>
      )}
    </svg>
  );
}

export function LunchTable() {
  return (
    <svg aria-hidden="true" className={styles.table} viewBox="0 0 150 30" preserveAspectRatio="none">
      <path d="M0 4H150V30H0Z" fill="#e2ae77" />
      <path d="M0 6h150M0 27h150" stroke="#ffda9e" strokeWidth="2" />
      <ellipse cx="73" cy="17" rx="35" ry="8" fill="#bb865f" />
      <ellipse cx="73" cy="15" rx="34" ry="8" fill="#fff8df" />
      <path d="M52 14l13-10 26 9v5H52Z" fill="#ae6343" />
      <path d="M52 14l13-10 26 9Z" fill="#ffeab0" stroke="#c58046" />
      <path d="M52 16h38" stroke="#719555" strokeWidth="2" />
      <circle cx="126" cy="10" r="6" stroke="#fff7de" strokeWidth="3" fill="none" />
      <rect x="106" y="3" width="19" height="16" rx="5" fill="#fff7de" />
      <ellipse cx="115.5" cy="4" rx="8" ry="2.5" fill="#754437" />
    </svg>
  );
}

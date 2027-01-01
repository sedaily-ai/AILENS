'use client';

import { useId } from 'react';
import styles from './story.module.css';

const towers = [44,33,60,40,54,35,24,47,58,34,28,42,23,53,47,36,54,65,34,39,61,50,32,52,70,36,44,59,30,45];

export function Signal() {
  const uid = useId().replaceAll(':', '');
  return (
    <figure className={`${styles.figure} ${styles.signal}`}>
      <figcaption>전파가 끊기면 어디까지 영향이 갈까</figcaption>
      <div className={styles.switch} role="group" aria-label="통신 상태 비교">
        <label><input type="radio" name={uid+"-signal"} defaultChecked />평상시</label>
        <label><input type="radio" name={uid+"-signal"} value="jam" />전파 교란 시</label>
      </div>
      <svg viewBox="0 0 560 270" aria-hidden="true">
        <defs>
          <linearGradient id={uid+"-night"} x2="0" y2="1">
            <stop stopColor="#101c39"/><stop offset="1" stopColor="#35659a"/>
          </linearGradient>
          <pattern id={uid+"-windows"} width="9" height="10" patternUnits="userSpaceOnUse">
            <path d="M1 3h4" stroke="#8fd5ff" strokeWidth="3"/>
          </pattern>
        </defs>
        <path fill={"url(#"+uid+"-night)"} d="M0 0H560V270H0Z"/>
        {[42,144,285,410,526,37,322,478,248,192,119,361].map((x,i)=>
          <circle key={x} cx={x} cy={12+(i*43)%118} r={i%3===0?1.6:1} fill="#c7e7ff" opacity=".65"/>)}
        <circle cx="491" cy="45" r="18" fill="#ffe8af"/>
        <path d="M0 152L65 167 118 159 208 184 275 166 306 174 401 149 520 174 560 166V270H0Z" fill="#264675"/>
        {towers.map((height,i)=><g key={i}>
          <rect x={i*19} y={244-height} width={18} height={height} fill={i%2?'#182d52':'#1e3861'}/>
          <rect x={i*19+2} y={248-height} width={14} height={height-6} fill={"url(#"+uid+"-windows)"} opacity=".32"/>
        </g>)}
        <path d="M0 236H560V270H0Z" fill="#0b1830"/>
        <path d="M0 249H560" stroke="#6687b0" strokeWidth="3" strokeDasharray="25 13"/>
        <g transform="translate(62 115)">
          <path d="M-10 121L-6 49H12L18 121" fill="#a2c1dc"/>
          <path d="M4 121V49H12L18 121" fill="#5777a4"/>
          <path d="M-29 13H33L20 52H-16Z" fill="#edf8ff"/>
          <path d="M-25 19H29L22 36H-18Z" fill="#279fe3"/>
          <path d="M-8 19L-6 36M10 19L8 36M3 12V-10" stroke="#142644" strokeWidth="4"/>
          <circle cx="3" cy="-11" r="4" fill="#ff9e68"/>
          <path d="M-28 43H31" stroke="#192947" strokeWidth="5"/>
        </g>
        <g className={styles.flight}><g transform="translate(244 71)">
          <g fill="#bde3ff" stroke="#091734" strokeWidth="3">
            <path d="M-54 -6H-40L0 5 40 -6H54V3L19 13H-19L-54 3Z"/>
            <rect x="-23" y="-4" width="46" height="23" rx="10" fill="#f5fbff"/>
            <rect x="-10" y="15" width="20" height="14" rx="5"/>
            <circle cy="22" r="5" fill="#247ac9"/>
          </g>
          {[-47,47].map(x=><g key={x}>
            <path d={`M${x} -6v-11`} stroke="#eef9ff" strokeWidth="6"/>
            <ellipse cx={x} cy="-17" rx="27" ry="3" fill="#7ddaff"/>
          </g>)}
        </g>
        </g>
        <g transform="translate(442 164) rotate(10)">
          <rect x="-26" y="-45" width="52" height="90" rx="10" fill="#07152d" stroke="#c8e6ff" strokeWidth="3"/>
          <rect x="-20" y="-35" width="40" height="69" rx="4" fill="#284b77"/>
          <path d="M-7 39H7" stroke="#eef8ff" strokeWidth="3"/>
          <g className={styles.ok} stroke="#58efd6" strokeWidth="5">
            {[0,1,2,3].map(i=><path key={i} d={`M${i*7-11} 10v-${6+i*6}`}/>)}
          </g>
          <path className={styles.lost} d="M-11 -11L11 11M-11 11L11 -11" stroke="#ff996b" strokeWidth="6"/>
        </g>
        <g className={styles.ripples} fill="none" strokeWidth="2.5">
          {[0,1,2].map(i=><circle key={i} cx="65" cy="104" r="80" style={{animationDelay:i*.28+'s'}}/>)}
        </g>
        <g fill="none" strokeDasharray="7 8" strokeWidth="3" className={styles.lines}>
          <path d="M149 30Q110 63 157 112M336 29Q382 64 336 109M389 140Q362 166 388 190"/>
        </g>
        <g className={styles.lost}>
          {[134,355].map(x=><g key={x} transform={`translate(${x} 74)`}>
            <circle r="16" fill="#ff9466"/>
            <path d="M-6 -6L6 6M6 -6L-6 6" stroke="#1a1b33" strokeWidth="4"/>
          </g>)}
        </g>
        <g fill="white" fontWeight="700" fontSize="20" textAnchor="middle">
          <text x="244" y="32">드론</text><text x="64" y="82">공항</text><text x="440" y="102">휴대전화</text>
        </g>
      </svg>
      <div className={styles.explanation}>
        <span>드론은 조종 신호와 위성 신호를, 휴대전화는 통신망 신호를 이용합니다.</span>
        <span>넓은 대역에 전파 교란이 일어나면 드론뿐 아니라 주변 휴대전화도 연결이 끊길 수 있습니다.</span>
      </div>
      <small>개념도 · 점선은 각 기기의 신호 상태를 나타냅니다.</small>
    </figure>
  );
}

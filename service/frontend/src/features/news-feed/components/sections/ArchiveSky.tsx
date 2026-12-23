import { memo, useId } from 'react';
import styles from './ArchiveSky.module.css';

type Era = 'blue' | 'violet' | 'sunset';

function Moon({ era }: { era: Era }) {
  return (
    <svg className={styles.moon} viewBox="0 0 48 48" fill="#fff1bf">
      {era === 'blue' && <>
        <path d="M29 9a16 16 0 1 0 9 25A17 17 0 0 1 29 9Z"/>
        <path d="m35 11 1.4 5.5L41 18l-4.6 1.5L35 25l-1.4-5.5L29 18l4.6-1.5Z"/>
      </>}
      {era === 'violet' && <g transform="rotate(-24 24 24)">
        <circle cx="24" cy="24" r="13" fill="#ffd39e"/>
        <path d="M11 25q13 5 26 0v2q-13 5-26 0" fill="#dd908e"/>
        <path d="M11 20C-8 24 8 29 24 29s32-5 13-9" fill="none" stroke="#fff1d5" strokeWidth="1.6"/>
      </g>}
      {era === 'sunset' && <path d="M10 24a14 14 0 1 1 28 0zm-5 2h38v2H5zm7 4h24v2H12zm5 4h14v1.5H17z"/>}
    </svg>
  );
}

// 한강철교의 객차와 수면의 불빛이 같은 속도로 지나가도록 하나의 좌표계에서 움직인다.
function NightTrain() {
  const id = useId();
  return (
    <>
      <defs>
        <g id={id}>
          <rect width="34" height="9" rx="1.4" fill="#282547" stroke="#ab6d72" strokeWidth=".5"/>
          <path d="M1 1h32" stroke="#ffce9a" strokeWidth=".8"/>
          <path d="M2 3h4v3H2zm6 0h3v3H8zm5 0h4v3h-4zm6 0h5v3h-5zm7 0h2v3h-2zm4 0h2v3h-2z" fill="#fff0b0"/>
          <path d="M1 7h32" stroke="#e57654" strokeWidth="1"/>
        </g>
        <linearGradient id={id + 'beam'}>
          <stop stopColor="#ffe6a0" stopOpacity="0"/><stop offset="1" stopColor="#fff4cd" stopOpacity=".95"/>
        </linearGradient>
      </defs>
      <g className={styles.train}>
        <g transform="translate(0 323)">
          <path d="M-32 10L1 5v3Z" fill={`url(#${id}beam)`}/>
          <use href={`#${id}`}/><use href={`#${id}`} x="35"/><use href={`#${id}`} x="70"/>
          <circle cx="1" cy="6" r="1.6" fill="#fffee6"/>
          <circle cx="104" cy="6" r="1" fill="#ff6454"/>
        </g>
        <g className={styles.wake} stroke="#ffe5a0" strokeLinecap="round">
          <path d="M0 361h30m5 0h32m6 0h26M5 366h16m7 0h19m6 0h37M-4 373h18m21 0h29m15 1h14" strokeWidth="1.4"/>
          <path d="M1 382h9m14-3h10m38 1h13M2 391h19m17-2h8m-34 11h14" opacity=".7"/>
        </g>
      </g>
    </>
  );
}

function River() {
  const id = useId();
  const paint = (name: string) => `url(#${id}${name})`;
  return (
    <>
      <defs>
        <linearGradient id={id + 'water'} x2="0" y2="1">
          <stop stopColor="#865382"/><stop offset=".17" stopColor="#37376c"/>
          <stop offset=".55" stopColor="#182957"/><stop offset="1" stopColor="#071631"/>
        </linearGradient>
        <linearGradient id={id + 'light'} x2="0" y2="1">
          <stop stopColor="#fff2af"/><stop offset=".3" stopColor="#ff9663" stopOpacity=".65"/>
          <stop offset="1" stopColor="#ee5685" stopOpacity="0"/>
        </linearGradient>
        <pattern id={id + 'arch'} width="68" height="32" patternUnits="userSpaceOnUse" y="329">
          <path d="M0 4h68v20h-3Q61 9 34 9T3 24H0Z" fill="#090f28"/>
          <path d="M3 24Q8 9 34 9t31 15" fill="none" stroke="#eba171" strokeWidth="1.3"/>
          <path d="M0 21h5v3H3v5H0m68-8h-5v3h2v5h3" fill="#101631"/>
          <path d="M0 5h68" stroke="#ffb26f" strokeWidth="1.5" strokeDasharray="2 4"/>
          <path d="M0 8h68" stroke="#7c4360" strokeWidth="1"/>
        </pattern>
        <g id={id + 'glint'}>
          <path fill={paint('light')} d="M-3 0H4L10 54H-8Z" opacity=".26"/>
          <path stroke={paint('light')} strokeWidth="1.35" d="M-2 0H2M-5 3h9m-7 3h6m-6 4h9m-14 3h11m-7 2h7m-8 4h6m-11 6h12m-5 3h9m-14 6h12m-16 8h8m-2 6h11"/>
        </g>
        <pattern id={id + 'ripple'} width="137" height="41" patternUnits="userSpaceOnUse">
          <path d="M2 4h12m3 0h10m8 6h29m-14 3h20m39-5h18m-99 10h11m-32 4h9m60-2h8m-30 5h46m8 7h23M15 34h30m-8-3h23m33 7h11" fill="none" stroke="#93abed" strokeWidth=".9" opacity=".45"/>
          <path d="M3 11h10m78-8h21m-88 25h10m30 8h20m28-18h15" stroke="#f68d93" opacity=".6"/>
        </pattern>
      </defs>
      <path fill={paint('water')} d="M0 349h340v61H0Z"/>
      <path fill="#080f29" opacity=".55" d="M0 351h340v4H0zM0 378l54 10-54 15zm340-18-51 7 51 5z"/>
      <g className={styles.ripples}>
        <rect fill={paint('ripple')} x="-20" y="352" width="380" height="60"/>
      </g>
      <g className={styles.glints}>
        {[6, 31, 62, 74, 112, 130, 142, 174, 198, 210, 247, 266, 278, 309, 334].map((x,i) =>
          <use key={x} href={`#${id}glint`} x={x} y={353 + i % 3} opacity={i % 3 === 1 ? .42 : .95}/>
        )}
      </g>
      <NightTrain />
      <rect width="340" height="31" y="329" fill={paint('arch')}/>
      <path d="M0 333h340" stroke="#0c142f" strokeWidth="2.2"/>
      <path d="M0 332h340" stroke="#ffae68" strokeWidth=".9"/>
    </>
  );
}

// 먼 산은 안개 속에 두고, 가까운 능선부터 차례로 진한 색을 쓴다.
function Seoul() {
  const id = useId();
  return (
    <>
      <defs>
        <pattern id={id} width="17" height="15" patternUnits="userSpaceOnUse">
          <path fill="#ffd692" d="M1 1h3v1H1zm5 0h1v1H6zm4 3h4v1h-4zm-9 3h2v1H1zm4 3h4v1H5zm7 2h2v1h-2z"/>
          <path fill="#ff936c" d="M2 4h5v1H2zm9 3h1v1h-1zm-8 6h2v1H3z"/>
        </pattern>
        <pattern id={id + 'blocks'} width="94" height="52" patternUnits="userSpaceOnUse" y="300">
          <path fill="#1d2143" d="M0 50V21h7v-5h6v14h6V10h4V7h4v3h2v16h5V15h8v19h6V22h10V3h9v20h3v-8h4v7h5V10h8v20h4v-5h3v25Z"/>
          <path fill={`url(#${id})`} d="M1 22h4v15H1zm19-10h8v19h-8zm15 6h5v15h-5zm15 6h6v10h-6zm9-20h7v28h-7zm21 8h6v25h-6z"/>
        </pattern>
        <radialGradient id={id + 'halo'}>
          <stop stopColor="#ff926e"/><stop offset="1" stopColor="#ff7755" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <path fill="#945577" opacity=".54" d="M0 294l30-18 36 14 32-8 13 5 25-6 17 1 12-5 22 4 15-8 16-2 12-6 36 7 26-12 24 3 24-10v79H0Z"/>
      <path fill="#56406c" opacity=".73" d="M0 287l20-6 26 8 12 1 19 8 24-9 18 4 10-2 21 5 24-5 14 2 32-9 32 5 29-12 21 3 38-12v64H0Z"/>
      <path fill="#333061" d="M0 288l10-4 15-4 6-4 9 1 12 6 9 1 14 9 19 6 30 11 32-6 27 4 28-7 49 8 21-6 59-15v60H0Z"/>
      <g fill="#171d43">
        <g className={styles.tower}>
          <path d="M25 282h17v-8H25zm6-6 1-32h3l1 32zm-2-31-3-9h15l-3 9zm2-9v-6h5v6z"/>
          <path d="M33.5 233V210" stroke="#191c41" strokeWidth="1.5"/>
          <path d="M33.5 222v10" stroke="#ffe1a3" strokeWidth="1.3"/>
          <path d="M27 238h13m-12 3h11m-6 5v23" stroke="#feb377" strokeWidth="1.4"/>
          <g className={styles.beacon}>
            <circle cx="33.5" cy="210" r="9" fill={`url(#${id}halo)`}/>
            <circle cx="33.5" cy="210" r="1.5" fill="#fff2c8"/>
          </g>
        </g>
        <path d="M278 316v-25h7v-3h5v28h6q1-35 9-66l3-2q3 14 4 68h6v-39h15v39Z"/>
        <path stroke="#ffcd99" strokeWidth="1.1" d="M297 310q1-34 8-58m1 2-1 37m2-37 2 25M318 279h14m-14 4h14"/>
        <path fill={`url(#${id})`} d="M279 291h9v25h-9zm20 2h11v23h-11zm21-7h11v30h-11z"/>
      </g>
      <rect y="300" transform="translate(0 -13)" width="340" height="50" fill={`url(#${id}blocks)`} opacity=".63"/>
      <rect y="300" width="340" height="50" fill={`url(#${id}blocks)`}/>
      <path fill="#11152f" d="M0 337h340v13H0Z"/>
      <path stroke="#e37869" strokeWidth="2" strokeDasharray="1 3 4 3 1 7 2 4" d="M0 346h340"/>
    </>
  );
}

function Dusk() {
  const id = useId();
  return (
    <>
      <defs>
        <linearGradient id={id + 'cloud'} x2="0" y2="1">
          <stop stopColor="#c7abff" stopOpacity=".08"/><stop offset=".8" stopColor="#f4add7" stopOpacity=".48"/>
          <stop offset="1" stopColor="#ffcb94" stopOpacity=".78"/>
        </linearGradient>
        <linearGradient id={id + 'tail'}>
          <stop stopColor="#fff7cb"/><stop offset="1" stopColor="#ffdcf9" stopOpacity="0"/>
        </linearGradient>
        <pattern id={id} width="149" height="132" patternUnits="userSpaceOnUse" fill="#ffefcf">
          <path d="M6 51h1v1H6zm130 55h1v1h-1zm-33-46h1v1h-1zm-82 27h1v1h-1zm39-18h1v1h-1zm27 56h1v1h-1z"/>
          <circle cx="33" cy="110" r=".7"/><circle cx="83" cy="55" r=".65"/>
          <circle cx="126" cy="82" r=".8"/><circle cx="48" cy="96" r=".55"/>
        </pattern>
      </defs>
      <rect y="45" width="340" height="190" fill={`url(#${id})`} opacity=".68"/>
      <g className={styles.twinkle} fill="#fff9ce">
        <path d="M18 77q0 5 4 5-4 0-4 5 0-5-4-5 4 0 4-5m300 41q0 7 4 7-4 0-4 7 0-7-4-7 4 0 4-7"/>
        <circle cx="306" cy="104" r="1"/><circle cx="66" cy="136" r="1.15"/>
        <circle cx="27" cy="59" r=".95"/><circle cx="284" cy="55" r=".75"/>
      </g>
      <g className={styles.meteor}>
        <path d="M0 0 40-20 1 1Z" fill={`url(#${id}tail)`}/>
        <circle r="1.1" fill="#fffdea"/>
      </g>
      <g fill={`url(#${id}cloud)`}>
        <g className={styles.haze}>
          <path d="M-35 163q10-8 18-6 12-12 26-7 6-6 20-4 9-5 24 1 11-3 24 2l30 2-85 5-9 4ZM232 180q22-5 33-3 10-7 21-5 9-16 28-9 13-12 23-8 8-6 33-6v22Z"/>
          <path d="m-50 176 70-8 68 1-95 5Zm274-46 126-17-29 8-41 4z"/>
        </g>
        <g className={styles.cloud}>
          <path d="M-40 225q9-8 25-6 13-7 30-5 16-12 35-7 6-7 17-4 8-5 25-1l20 3-32 5-14-1-29 9Zm234 14q22-7 44-5 10-3 27-4 7-6 24-4 14-8 26-5 8-4 21-2 10-10 55-8v12Z"/>
          <path d="m-44 248 128-16-30 8zm160-11 73-6-42 5zm117-32 72-10 57-4-41 6z"/>
        </g>
      </g>
    </>
  );
}

// 배경은 고정된 좌표계에서만 움직인다. 날짜 다이얼을 돌려도 열차의 위치가 초기화되지 않는다.
export const ArchiveSky = memo(function ArchiveSky({ era }: { era: Era }) {
  return (
    <>
      <svg className={styles.sky} viewBox="0 0 340 410" preserveAspectRatio="none" aria-hidden>
        <Dusk />
        <Seoul />
        <River />
      </svg>
      <Moon era={era} />
    </>
  );
});

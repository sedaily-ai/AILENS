/** 생활 물가 데이터의 품목 ID에 대응하는 작은 인쇄 삽화. 품목명은 옆의 텍스트가 읽힌다. */
export function PriceIcon({ id, size = 36 }: { id: string; size?: number }) {
  const dark = '#17323b';
  const rice = '#fff5d9';
  const red = '#c9472c';
  const gold = '#efb53b';
  const teal = '#307e77';
  const stew = id === 'kimchi_stew';
  const cold = id === 'naengmyeon';
  const bus = id === 'bus';
  if (!['naengmyeon', 'kimchi_stew', 'jajangmyeon', 'subway', 'bus'].includes(id)) return null;
  return <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" fill={dark}
    stroke={dark} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
    <ellipse cx="24" cy="42" rx="19" ry="2" opacity=".16" stroke="none"/>
    {bus ? <g transform="rotate(-6 24 25)">
      <path d="M4 33V15Q4 10 10 10H35Q39 10 40 15L45 29V36H4Z" fill={teal}/>
      <path d="M4 25H43V30H4Z" fill={rice} stroke="none"/>
      <path d="M7 15H35L39 23H7Z"/><path d="M14 15V23M21 15V23M28 15V23" stroke={rice}/>
      <path d="M10 11H25" stroke={red} strokeWidth="3"/>
      <path d="M23 25H29V35H23Z" fill={gold}/>
      <circle cx="12" cy="36" r="4"/><circle cx="36" cy="36" r="4"/>
      <path d="M12 36h.1M36 36h.1M41 28h2" stroke={rice} strokeWidth="2.5"/>
    </g> : id === 'subway' ? <>
      <path d="M10 44L19 32H29L38 44M13 41H35M24 11L16 5H32Z" fill="none"/>
      <rect x="9" y="9" width="30" height="28" rx="7" fill={rice}/>
      <path d="M10 27H38V32Q38 35 34 35H14Q10 35 10 32Z" fill={red} stroke="none"/>
      <rect x="13" y="16" width="22" height="9" rx="2"/>
      <path d="M24 16V25" stroke={rice}/><path d="M20 12.5H28" stroke={teal}/>
      <circle cx="16" cy="31" r="2.5" fill={gold}/><circle cx="32" cy="31" r="2.5" fill={gold}/>
    </> : <>
      <path d="M16 36V41H32V36Z" fill={cold ? teal : red}/>
      <path d="M4 24Q7 41 24 40Q41 41 44 24Z" fill={stew ? dark : cold ? teal : red}/>
      <ellipse cx="24" cy="24" rx="20" ry="7" fill={rice}/>
      <ellipse cx="24" cy="24" rx="17" ry="5" fill={stew ? red : cold ? '#89b7af' : '#4b2b20'} stroke="none"/>
      {stew ? <><path d="M16 14q3-2 0-6m8 5q3-4 0-8m8 9q3-2 0-6M2 25h3m38 0h3" fill="none"/>
        <path d="M13 23l5-3 5 3-4 4zM26 20l9 2-2 4-8-2z" fill={rice} stroke="none"/></> :
        <><path d="M11 33Q24 39 37 33" stroke={rice} fill="none"/>
          <path d="M19 14L41 4M20 16L44 9" stroke={red} strokeWidth="2.4"/>
          <path d="M17 25C24 19 13 14 23 12Q28 11 24 18T26 25M11 24l3 1m15-1 6-1" fill="none" stroke={cold ? rice : gold} strokeWidth="2"/>
          {cold && <><circle cx="32" cy="21" r="5" fill={rice}/><circle cx="32" cy="21" r="2.5" fill={gold} stroke="none"/></>}
        </>}
      <path d="M20 23l8-3m-5 6 7-3" stroke="#79aa51" strokeWidth="2"/>
    </>}
  </svg>;
}

import s from './DialControls.module.css';

export function InkIcon({ name }: { name: 'calendar' | 'dice' | 'save' }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 36 36" width="27" height="27" fill="none" stroke="#233c3b" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {name === 'dice' ? <>
        <path fill="#dd5831" d="M22 2 Q24 1 26 3 L34 10 Q36 12 33 15 L25 23 13 13Z"/>
        <path fill="#fff4ce" d="M2 16 Q1 13 4 12 L18 8 Q21 7 22 11 L26 25 Q27 28 24 29 L10 34 Q7 35 6 31Z"/>
        <path stroke="#bc4220" strokeWidth="4" d="M8 16h.1M14 21h.1M20 26h.1"/>
        <path stroke="#fff3cf" strokeWidth="3" d="M24 7h.1M30 12h.1"/>
        <path d="M4 22l3 9 3 1m17-12 6-6M9 6l-2-3M4 9 1 8"/>
      </> : name === 'calendar' ? <>
        <path fill="#fff7db" d="M4 8 31 6 33 30 6 33Z"/>
        <path fill="#dc542c" d="M3 8 31 6 32 13 4 15Z"/>
        <path d="M10 4l1 6m12-7 1 6M10 20h2m5-.5h2m5-.5h2M11 26h2m5-.5h2"/>
        <path stroke="#be4426" d="M28 23q-6-2-5 3t6-1l-2-3"/>
      </> : <>
        <path fill="#fff4cd" d="M6 6 26 3 30 29 10 33Z"/>
        <path d="M12 13l11-2m-10 7 11-2m-10 7 6-1"/>
        <path fill="#d44c2b" d="M19 4 28 3 30 19 24 15 21 20Z"/>
      </>}
    </svg>
  );
}

export function DateReels({ date }: { date: string }) {
  return (
    <div className={s.reels} role="status" aria-label="신문 날짜를 뽑고 있어요">
      {date.split('-').map((value, i) => {
        const count = 15 + 4 * i;
        const limit = [67, 12, 31][i];
        return <div key={i} aria-hidden="true">
          <div><div style={{animationDuration: (990 + 285 * i) + 'ms'}}>
            {Array.from({length:count}, (_, n) => (
              <b key={n}>{String((n * 7 + 3) % limit + (i ? 1 : 1960)).padStart(2,'0')}</b>
            ))}
            <b>{value}</b>
          </div></div>
          {['년','월','일'][i]}
        </div>;
      })}
    </div>
  );
}

'use client';

import { useState } from 'react';
import w from './widgets.module.css';

const man = (n: number) => (n >= 10000 ? `${Math.floor(n / 10000).toLocaleString()}억${n % 10000 ? ` ${(n % 10000).toLocaleString()}만` : ''} 원` : `${n.toLocaleString()}만 원`);

/** 출처 한 줄 */
export function Src({ children }: { children: React.ReactNode }) {
  return <p className={w.src}>기자가 쓴 사실 · {children}</p>;
}

/** 큰 숫자 하나 */
export function BigFact({ value, unit, label, note }: { value: string; unit?: string; label: string; note?: string }) {
  return (
    <div className={w.big}>
      <p className={w.bigV}>{value}<small>{unit}</small></p>
      <p className={w.bigL}>{label}</p>
      {note && <p className={w.bigN}>{note}</p>}
    </div>
  );
}

/** 송년회 계산기 — 인원 × 1인 가격대(기사 수치). 호텔 "20만 원대"는 하한 20만 원으로만 계산. */
export function PartyCalc() {
  const [n, setN] = useState(5);
  return (
    <div className={w.box}>
      <label className={w.sliderL}>
        <span>우리 팀 인원 <b>{n}명</b></span>
        <input type="range" min={2} max={50} value={n} onChange={(e) => setN(Number(e.target.value))} />
      </label>
      <div className={w.bills}>
        <div className={`${w.bill} ${w.billHotel}`}>
          <p className={w.billK}>특급호텔 뷔페</p>
          <p className={w.billP}>1인 20만 원대</p>
          <p className={w.billT}>{man(n * 20)}<small> 이상</small></p>
        </div>
        <div className={w.bill}>
          <p className={w.billK}>일반 뷔페</p>
          <p className={w.billP}>1인 2만~4만 원대</p>
          <p className={w.billT}>{man(n * 2)}<small> ~ </small>{man(n * 4)}</p>
        </div>
      </div>
      <p className={w.note}>
        {n >= 5 ? '5명만 모여도 호텔 뷔페는 100만 원을 넘어요.' : '인원을 늘려 보세요.'} 계산은 기사에 나온 가격대(호텔 20만 원대 하한, 일반 2만~4만 원대)를 곱한 값이에요.
      </p>
      <Src>서울경제 2026.12.17 「호텔 뷔페 23만원 시대…송년회는 2만원대 가성비 뷔페로」</Src>
    </div>
  );
}

/** 가격표 뒤집기 — 원조와 듀프 */
export function PriceFlip({ items }: { items: { what: string; orig: string; dupe: string; origName: string; dupeName: string }[] }) {
  const [open, setOpen] = useState<Record<number, boolean>>({});
  return (
    <div className={w.tags}>
      {items.map((it, i) => (
        <button key={it.what} type="button" className={`${w.tag} ${open[i] ? w.tagOpen : ''}`} onClick={() => setOpen((o) => ({ ...o, [i]: !o[i] }))} aria-pressed={!!open[i]}>
          <span className={w.tagHole} aria-hidden />
          <span className={w.tagWhat}>{it.what}</span>
          <span className={w.tagFace}>
            {open[i] ? (
              <><b>{it.dupe}</b><em>{it.dupeName}</em></>
            ) : (
              <><b>{it.orig}</b><em>{it.origName}</em></>
            )}
          </span>
          <span className={w.tagHint}>{open[i] ? '듀프 가격' : '원조 가격 · 눌러서 뒤집기'}</span>
        </button>
      ))}
    </div>
  );
}

/** 전후 막대 비교(작년/올해 등) — 토글로 전환 */
export function CompareBars({ rows, a, b, unit, srcNode }: { rows: { label: string; a: number; b: number }[]; a: string; b: string; unit: string; srcNode: React.ReactNode }) {
  const [side, setSide] = useState<'a' | 'b'>('a');
  const max = Math.max(...rows.flatMap((r) => [r.a, r.b]));
  return (
    <div className={w.box}>
      <div className={w.seg}>
        <button type="button" aria-pressed={side === 'a'} onClick={() => setSide('a')}>{a}</button>
        <button type="button" aria-pressed={side === 'b'} onClick={() => setSide('b')}>{b}</button>
      </div>
      <div className={w.bars}>
        {rows.map((r) => {
          const v = side === 'a' ? r.a : r.b;
          return (
            <div key={r.label} className={w.barRow}>
              <span>{r.label}</span>
              <div className={w.track}><i className={side === 'b' ? w.on : ''} style={{ width: `${Math.max(1.5, (v / max) * 100)}%` }} /></div>
              <b>{v.toLocaleString()}{unit}</b>
            </div>
          );
        })}
      </div>
      {srcNode}
    </div>
  );
}

/** 맡길까 말까 — 독자 선택 후 서비스 설계 공개 */
export function DelegateGame({ tasks }: { tasks: { id: string; label: string; approval: string[] }[] }) {
  const [pick, setPick] = useState<Record<string, 'ai' | 'me'>>({});
  const done = tasks.every((t) => pick[t.id]);
  return (
    <div className={w.box}>
      <ul className={w.tasks}>
        {tasks.map((t) => (
          <li key={t.id}>
            <span className={w.taskL}>{t.label}</span>
            <div className={w.seg2}>
              <button type="button" aria-pressed={pick[t.id] === 'ai'} onClick={() => setPick((p) => ({ ...p, [t.id]: 'ai' }))}>AI에 맡김</button>
              <button type="button" aria-pressed={pick[t.id] === 'me'} onClick={() => setPick((p) => ({ ...p, [t.id]: 'me' }))}>내가 확인</button>
            </div>
            {done && (
              <p className={w.reveal}>
                {t.approval.length ? <>이용자 최종 승인으로 설계: <b>{t.approval.join(' · ')}</b></> : '기사에 승인 단계 언급 없음'}
              </p>
            )}
          </li>
        ))}
      </ul>
      {!done && <p className={w.note}>모두 고르면 서비스들이 실제로 어떻게 설계됐는지 나와요.</p>}
      {done && (
        <p className={w.note}>
          내가 &lsquo;내가 확인&rsquo;을 고른 {tasks.filter((t) => pick[t.id] === 'me').length}개 중{' '}
          {tasks.filter((t) => pick[t.id] === 'me' && t.approval.length).length}개는 서비스도 사람의 최종 승인을 거치게 했어요.
        </p>
      )}
      <Src>버드: 서울경제 2026.12.16 · 하츠: 2026.12.17(설계 예정) · 제미나이 에이전트: 2026.12.16 브리핑 기사</Src>
    </div>
  );
}

/** 봉투 열기 */
export function Envelopes({ items, totalNote }: { items: { to: string; amount: number; detail: string }[]; totalNote: string }) {
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const opened = items.filter((_, i) => open[i]);
  return (
    <div className={w.box}>
      <div className={w.envs}>
        {items.map((it, i) => (
          <button key={it.to} type="button" className={`${w.env} ${open[i] ? w.envOpen : ''}`} onClick={() => setOpen((o) => ({ ...o, [i]: true }))}>
            <span className={w.flap} aria-hidden />
            <span className={w.envTo}>{it.to}</span>
            {open[i] ? <><b className={w.envAmt}>{man(it.amount)}</b><span className={w.envD}>{it.detail}</span></> : <span className={w.envD}>눌러서 열기</span>}
          </button>
        ))}
      </div>
      <p className={w.note}>
        {opened.length === items.length ? `세 봉투를 더하면 ${man(items.reduce((a, x) => a + x.amount, 0))}이에요. ${totalNote}` : `${opened.length} / ${items.length}개 열었어요.`}
      </p>
    </div>
  );
}

/** 현장 목소리 */
export function Quotes({ items }: { items: { q: string; who: string }[] }) {
  return (
    <ul className={w.quotes}>
      {items.map((x) => <li key={x.q}><p>&ldquo;{x.q}&rdquo;</p><span>{x.who}</span></li>)}
    </ul>
  );
}

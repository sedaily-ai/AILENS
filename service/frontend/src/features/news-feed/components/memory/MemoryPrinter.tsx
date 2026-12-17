'use client';

import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import type { ChangeEvent } from 'react';
import { parseDate } from '../birthday/lib/birthdayModel';
import { dateFromDigits } from '../birthday/lib/birthdayDial';
import { barcodeBackground } from '../birthday/lib/dayReceipt';
import { useBirthdayToday } from '../birthday/lib/useBirthdayToday';
import { SEED_COLLECTIONS } from './data/seedCollections';
import { loadDayArticles, summarize, type MemoryArticle } from './lib/dayArticles';
import { indicatorRows, loadYearFile, type IndicatorRow } from './lib/indicators';
import { levelOf, serialOf } from './lib/memoryModel';
import { useDrawer, useSavedDate } from './lib/memoryStore';
import Link from 'next/link';
import { MEMORY_PATHS } from './data/memoryRoutes';
import { MemoryMaker } from './MemoryMaker';
import { STREET_DATE } from './street/streetModel';
import styles from './memoryPrinter.module.css';

// 첫 화면 — 영수증을 먼저 뽑는 발행기. 날짜 하나만 고르고 [영수증 뽑기]를 누르면 슬롯에서 영수증이 밀려 나온다.
// 사진·헤드라인·사연은 그다음 단계([사진 얹어 1면 만들기])에서만 열린다(MemoryMaker 재사용).
const EXAMPLE = SEED_COLLECTIONS.find(seed => seed.date === '2009-11-28')?.date ?? '2009-11-28';
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const readHashDate = () => { const match = /(?:^|[#&])date=(\d{4}-\d{2}-\d{2})/.exec(window.location.hash); return match ? match[1] : ''; };
const subscribeHash = (callback: () => void) => { window.addEventListener('hashchange', callback); return () => window.removeEventListener('hashchange', callback); };
const longDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${y}년 ${m}월 ${d}일 (${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`; };

interface Printed { date: string; createdAt: string; serial: string; rows: IndicatorRow[]; top: MemoryArticle | null; note: string }

export function MemoryPrinter() {
  const id = useId();
  const today = useBirthdayToday();
  const hashDate = useSyncExternalStore(subscribeHash, readHashDate, () => '');
  const [typed, setTyped] = useState<string | null>(null);
  const digits = typed ?? (hashDate && parseDate(hashDate) ? hashDate : today).replaceAll('-', '');
  const iso = digits.length === 8 ? dateFromDigits(digits) : '';
  const input = useRef<HTMLInputElement>(null);
  const makerRef = useRef<HTMLElement>(null);
  const [saved, setSaved] = useSavedDate('birthday');
  const [asking, setAsking] = useState(false);
  const [askDraft, setAskDraft] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [printed, setPrinted] = useState<Printed | null>(null);
  const [done, setDone] = useState(false);
  const [kept, setKept] = useState<string | null>(null);
  const [showMaker, setShowMaker] = useState(false);
  const drawer = useDrawer();
  // 그날의 거리 버튼이 뜨면 3D 장면을 미리 받아 두어, 눌렀을 때 기다리지 않고 바로 들어가게 한다.
  const streetReady = printed?.date === STREET_DATE;
  useEffect(() => { if (streetReady) void import('./street/StreetScene'); }, [streetReady]);

  const pick = (date: string) => { setTyped(date.replaceAll('-', '')); setError(''); input.current?.focus(); };
  const onDigits = (event: ChangeEvent<HTMLInputElement>) => { setTyped(event.target.value.replace(/\D/g, '').slice(0, 8)); setError(''); };

  async function printReceipt() {
    if (busy) return;
    if (!iso || !parseDate(iso, today)) { setError(digits.length < 8 ? '날짜 8자리를 모두 넣어 주세요.' : '1900년 1월 1일부터 오늘까지의 실제 날짜를 넣어 주세요.'); return; }
    setBusy(true); setDone(false); setKept(null); setShowMaker(false);
    try {
      const [file, articles] = await Promise.all([loadYearFile(Number(iso.slice(0, 4))), loadDayArticles(iso)]);
      const createdAt = new Date().toISOString();
      const top = articles.status === 'ok' ? articles.articles[0] ?? null : null;
      const note = articles.status === 'ok' ? (articles.substitutedFor ? `이 날은 지면이 없어 ${articles.substitutedFor} 지면을 실었어요.` : '')
        : articles.status === 'empty' ? '이 날은 보관된 1면이 없어요.' : articles.status === 'error' ? '1면을 불러오지 못했어요.' : '';
      setPrinted({ date: iso, createdAt, serial: serialOf(iso, createdAt), rows: indicatorRows(iso, file), top, note });
    } catch {
      // 지표나 1면을 받다 실패해도 버튼이 '뽑는 중…'에 멈추지 않게 한다.
      setError('영수증을 뽑지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    }
    setBusy(false);
  }

  function keep() {
    if (!printed) return;
    const added = drawer.save({ date: printed.date, headline: '', story: '', visibility: 'private', photo: null, createdAt: printed.createdAt });
    const count = drawer.items.length + (added ? 1 : 0);
    setKept(added ? `서랍에 보관했어요 · 영수증 수집가 Lv.${levelOf(count)}` : '이미 서랍에 있는 영수증이에요.');
  }
  function openMaker() {
    setShowMaker(true);
    window.setTimeout(() => makerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }
  function saveBirthday() {
    const date = askDraft.replace(/\D/g, '').length === 8 ? dateFromDigits(askDraft) : '';
    if (!date || !parseDate(date, today)) { setError('YYYYMMDD 8자리 실제 날짜로 넣어 주세요.'); return; }
    setSaved(date); setAsking(false); setAskDraft(''); pick(date);
  }

  const cells = Array.from({ length: 8 }, (_, i) => digits[i]);
  return <div className={styles.wrap}>
    <div className={styles.stage}><div className={styles.stageInner}>
      {/* 본체는 사진(시안에서 잘라 3배 확대). 날짜 창·칩·버튼·배출구는 사진 위에 같은 자리로 덮어 그려 실제로 동작하게 한다. */}
      <div className={styles.unit} data-printing={(printed && !done) || undefined} data-idle={!printed || undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.photo} src="/timemachine/printer/body.png" alt="" width={1230} height={876} draggable={false} />
        <div className={styles.tray}>
          <label htmlFor={`${id}-digits`} className={styles.sr}>날짜 8자리 (연월일)</label>
          <input id={`${id}-digits`} ref={input} className={styles.digits} type="text" inputMode="numeric" autoComplete="off" maxLength={10} value={digits} onChange={onDigits}
            onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void printReceipt(); } }} />
          <div className={styles.display} role="button" tabIndex={-1} title="눌러서 날짜 입력" onClick={() => input.current?.focus()}>
            {[[0, 4], [4, 6], [6, 8]].map(([from, to], group) => <span key={from} style={{ display: 'contents' }}>
              {group > 0 && <span className={styles.dot} aria-hidden="true">.</span>}
              <span className={styles.group} aria-hidden="true">
                {cells.slice(from, to).map((ch, i) => <span key={`${from + i}-${ch ?? ''}`} className={styles.tile} data-empty={ch === undefined || undefined} data-next={from + i === digits.length || undefined}>{ch ?? '–'}</span>)}
              </span>
            </span>)}
          </div>
        </div>
        <div className={styles.row}>
          <div className={styles.chips} role="group" aria-label="날짜 바로 고르기">
            <button type="button" className={styles.chip} data-on={iso === today || undefined} onClick={() => pick(today)}>오늘</button>
            <button type="button" className={styles.chip} data-on={(saved && iso === saved) || undefined} onClick={() => (saved ? pick(saved) : setAsking(true))}>내 생일</button>
            <button type="button" className={styles.chip} data-on={iso === EXAMPLE || undefined} onClick={() => pick(EXAMPLE)}>{EXAMPLE}</button>
          </div>
          <button type="button" className={styles.print} disabled={busy} onClick={() => void printReceipt()}>
            <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6V2h8v4M4 12H2.5V6.5h11V12H12M4 9.5h8V14H4z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /></svg>
            {busy ? '뽑는 중…' : '영수증 뽑기'}
          </button>
        </div>
        <div className={styles.hintLine}>
          {asking && <div className={styles.ask} role="group" aria-label="내 생일 입력">
        <label htmlFor={`${id}-bd`}>생일을 알려 주세요</label>
        <input id={`${id}-bd`} type="text" inputMode="numeric" placeholder="YYYYMMDD" maxLength={10} value={askDraft} autoFocus onChange={event => setAskDraft(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); saveBirthday(); } }} />
        <button type="button" onClick={saveBirthday}>저장</button>
        <span>이 기기에만 저장돼요.</span>
      </div>}
          {!asking && (error ? <p className={styles.error} role="alert">{error}</p> : <p className={styles.hint}>날짜 창을 눌러 숫자 8자리를 입력하세요 · 예) 20091128</p>)}
        </div>
        <div className={styles.slotPatch} aria-hidden="true" />
      </div>
      {printed && <div className={styles.slot}>
        <article key={printed.serial} className={styles.paper} aria-label="뽑은 영수증" onAnimationEnd={() => setDone(true)}>
          <h2 className={styles.rTitle}>★ 서울경제 타임머신 ★</h2>
          <p className={styles.rSub}>{longDate(printed.date)}</p>
          <p className={styles.rSub}>발행번호 #{printed.serial}</p>
          <hr className={styles.rDash} />
          <p className={styles.rHead}>[ 그날의 경제 지표 ]</p>
          {printed.rows.length ? <ul className={styles.rRows}>
            {printed.rows.map(row => <li key={row.key} className={styles.rRow}><span>{row.label}<small>{row.basis}</small></span><i className={styles.lead} aria-hidden="true" /><b>{row.value}</b></li>)}
          </ul> : <p className={styles.rEmpty}>이 날은 기록된 지표가 없어요.</p>}
          <hr className={styles.rDash} />
          <p className={styles.rHead}>★ {printed.top?.section ?? '종합'} 1면 뉴스 ★</p>
          {printed.top ? <div className={styles.rNews}><strong>{printed.top.title}</strong><p>{summarize(printed.top.summary, 70)}</p></div> : null}
          {printed.note && <p className={styles.rEmpty}>{printed.note}</p>}
          <div className={styles.rBar} style={{ backgroundImage: barcodeBackground(printed.serial) }} aria-hidden="true" />
          <p className={styles.rSerial} aria-hidden="true">{printed.serial.replace('-', '')}</p>
        </article>
      </div>}

      {printed && done && <>
        <div className={styles.actions}>
          <button type="button" className={styles.keep} disabled={kept !== null} onClick={keep}>서랍에 보관</button>
          <button type="button" className={styles.next} onClick={openMaker}>사진 얹어 1면 만들기 →</button>
          {printed.date === STREET_DATE && <Link className={styles.walk} href={MEMORY_PATHS.street}>그날의 거리 걷기 →</Link>}
        </div>
        {kept && <p className={styles.kept} role="status">{kept}</p>}
      </>}
    </div></div>

    {printed && showMaker && <section ref={makerRef} className={styles.makerBlock} aria-label="사진 얹어 1면 만들기">
      {/* main의 입력 화면은 초안(MemoryDraft)을 받는다 — 프린터가 뽑은 날짜로 빈 초안을 만들어 넘기고, 끝나면 맨 위로 돌아온다. */}
      <MemoryMaker initial={{ date: printed.date, headline: '', story: '', visibility: 'private', photo: null, createdAt: new Date().toISOString() }}
        done={() => { setShowMaker(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
    </section>}
  </div>;
}

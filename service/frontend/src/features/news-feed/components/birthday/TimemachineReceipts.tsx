'use client';

import { useId, useRef, useState } from 'react';
import { BirthdayCollection } from './BirthdayCollection';
import { BirthdayDateDial } from './BirthdayDateDial';
import { DayReceipt } from './DayReceipt';
import { SAMPLE_PREVIEW } from './data/sampleReceipts';
import { loadDayHeadline, yearsAgo } from './lib/dayReceipt';
import { parseDate } from './lib/birthdayModel';
import { useBirthdayToday } from './lib/useBirthdayToday';
import { randomDay } from './lib/receiptCollection';
import { useReceiptCollection } from './lib/useReceiptCollection';
import market from './birthdayMarket.module.css';
import styles from './dayReceipt.module.css';

/**
 * 타임머신 영수증 — 아무 날짜나 골라 그날의 영수증을 뽑고, 뽑은 영수증은 수첩에 한 장씩 모인다(연대별 도장판).
 * 날짜만 이 브라우저에 저장한다. 이미 모은 날짜를 다시 뽑으면 새로 모으지 않고 그 영수증을 다시 꺼낸다.
 */
export function TimemachineReceipts() {
  const id = useId();
  const today = useBirthdayToday();
  const { list, collect } = useReceiptCollection();
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? yearsAgo(today, 10);
  const [shownDate, setShownDate] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [error, setError] = useState('');
  const stage = useRef<HTMLDivElement>(null);
  const shown = shownDate ? list.find(receipt => receipt.date === shownDate) ?? null : null;

  async function print(target: string) {
    if (!parseDate(target, today)) { setError('1900년 1월 1일부터 오늘까지의 날짜를 골라 주세요.'); return; }
    setError('');
    const known = list.find(receipt => receipt.date === target);
    if (known) { setShownDate(target); setFresh(false); return; }
    setPrinting(true);
    setShownDate(null);
    const headline = await loadDayHeadline(target);
    collect(target, headline);
    setShownDate(target);
    setFresh(true);
    setPrinting(false);
    requestAnimationFrame(() => stage.current?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  }

  function surprise() {
    const target = randomDay(today, list.map(receipt => receipt.date));
    setPicked(target);
    void print(target);
  }

  function reopen(target: string) {
    setPicked(target);
    void print(target);
    document.getElementById(`${id}-machine`)?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  return <section className={styles.studio} aria-labelledby={`${id}-title`}>
    <div id={`${id}-machine`} className={styles.machine} data-clarity-mask="true">
      <div className={styles.controls}>
        <p className={styles.eyebrow}>타임머신 영수증</p>
        <h2 id={`${id}-title`} className={styles.title}>그날의 영수증을 뽑아요</h2>
        <p className={styles.sub}>날짜를 고르면 그날의 최저시급과 서울경제 기사가 영수증으로 나와요.<br />뽑은 영수증은 수첩에 모여요.</p>
        <div className={`${market.market} ${styles.dial}`}>
          <BirthdayDateDial subject="day" today={today} value={date} onChange={value => { setPicked(value); setError(''); }} errorId={`${id}-error`} />
        </div>
        <p id={`${id}-error`} role="alert" className={styles.error}>{error}</p>
        <div className={styles.buttons}>
          <button type="button" className={styles.print} onClick={() => void print(date)} disabled={printing} aria-busy={printing}>
            {printing ? '영수증을 뽑는 중…' : list.some(receipt => receipt.date === date) ? '이 날 영수증 다시 보기' : '영수증 뽑기'}
          </button>
          <button type="button" className={styles.random} onClick={surprise} disabled={printing}>아무 날이나 뽑기</button>
        </div>
      </div>
      <div ref={stage} className={styles.stage} aria-live="polite">
        <div className={styles.slot} aria-hidden="true" data-busy={printing || undefined}>AI LENS TIME PRINTER</div>
        <div className={styles.paper}>
          {shown
            ? <DayReceipt key={shown.date} date={shown.date} no={shown.no} headline={shown.headline} today={today} printing={fresh} />
            : printing ? <p className={styles.waiting}>그날 기사를 찾고 있어요.</p>
              : <DayReceipt date={SAMPLE_PREVIEW.date} no={SAMPLE_PREVIEW.no} today={today} sample />}
        </div>
      </div>
    </div>
    <BirthdayCollection embedded onOpen={reopen} />
  </section>;
}

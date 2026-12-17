'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { BirthdayCollection } from './BirthdayCollection';
import { BirthdayDateDial } from './BirthdayDateDial';
import { DayReceipt } from './DayReceipt';
import { InkFilter } from './InkFilter';
import { PrintSheet, printReceipt } from './PrintSheet';
import { StampCelebration } from './StampCelebration';
import { SAMPLE_PREVIEW } from './data/sampleReceipts';
import { loadDayHeadline, yearsAgo } from './lib/dayReceipt';
import { parseDate } from './lib/birthdayModel';
import { printerSound } from './lib/printerSound';
import { deliverImage, drawReceiptImage } from './lib/receiptImage';
import { completedStamp, randomDay, type Stamp } from './lib/receiptCollection';
import { useRenderedImage } from './lib/useRenderedImage';
import { useBirthdayToday } from './lib/useBirthdayToday';
import { useReceiptCollection } from './lib/useReceiptCollection';
import { useSoundOn } from './lib/useSoundOn';
import { SITE_URL } from '@/shared/constants/site';
import market from './birthdayMarket.module.css';
import styles from './dayReceipt.module.css';

/** 영수증이 밀려 나오는 시간(ms)과 칸 수 — dayReceipt.module.css의 printOut 애니메이션(1.4s, steps(18))과 같은 값이다. */
const FEED_MS = 1400;
const FEED_STEPS = 18;

/**
 * 타임머신 영수증 — 아무 날짜나 골라 그날의 영수증을 뽑고, 뽑은 영수증은 수첩에 한 장씩 모인다(연대별 도장판).
 * 날짜만 이 브라우저에 저장한다. 이미 모은 날짜를 다시 뽑으면 새로 모으지 않고 그 영수증을 다시 꺼낸다.
 * 뽑는 동안 소리가 난다(모터 → 한 칸씩 밀려 나옴 → 뜯김 → 벨 → 도장). 소리는 끌 수 있다.
 */
export function TimemachineReceipts() {
  const id = useId();
  const today = useBirthdayToday();
  const { list, collect } = useReceiptCollection();
  const [soundOn, setSoundOn] = useSoundOn();
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? yearsAgo(today, 10);
  const [shownDate, setShownDate] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);
  const [fresh, setFresh] = useState(false);
  const [error, setError] = useState('');
  const [celebrate, setCelebrate] = useState<Stamp | null>(null);
  const [toolStatus, setToolStatus] = useState('');
  const stage = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const shown = shownDate ? list.find(receipt => receipt.date === shownDate) ?? null : null;

  // 영수증 이미지는 미리 그려 둔다 — 공유 창은 버튼을 누른 순간에 열어야 한다.
  const image = useRenderedImage(shown ? `${shown.date}-${shown.no}` : null, canvas => {
    if (shown) drawReceiptImage(canvas, { date: shown.date, no: shown.no, issuedAt: shown.issuedAt, headline: shown.headline, today });
  }, shown ? `AI LENS 타임머신 영수증 발급 완료 ${shown.headline ?? ''}` : '');
  async function deliver(mode: 'share' | 'save') {
    if (!shown || !image.blob.current) { setToolStatus('이미지를 만드는 중이에요. 잠시 뒤 다시 눌러 주세요.'); return; }
    const done = await deliverImage(image.blob.current, `lens-receipt-${shown.date}.png`, mode, { title: '타임머신 영수증', text: `${shown.date.replaceAll('-', '.')} 영수증 · AI LENS`, url: `${SITE_URL}/timemachine` });
    setToolStatus(done === 'shared' ? '공유했어요.' : done === 'saved' ? (mode === 'share' ? '이 기기에서는 바로 공유할 수 없어 이미지로 저장했어요.' : '이미지로 저장했어요.') : '');
  }

  // 페이지를 떠나거나 다시 뽑을 때 예약해 둔 소리를 멈춘다.
  const clearTimers = () => { timers.current.forEach(window.clearTimeout); timers.current = []; printerSound.motorOff(); };
  useEffect(() => clearTimers, []);

  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  async function print(target: string) {
    if (!parseDate(target, today)) { setError('1900년 1월 1일부터 오늘까지의 날짜를 골라 주세요.'); return; }
    setError('');
    setToolStatus('');
    clearTimers();
    if (soundOn) printerSound.unlock();
    const known = list.find(receipt => receipt.date === target);
    if (known) {
      setShownDate(target); setFresh(false);
      if (soundOn) printerSound.tear();
      return;
    }
    setPrinting(true);
    setShownDate(null);
    if (soundOn) printerSound.motorOn();
    const completed = completedStamp(list, target, today);
    const headline = await loadDayHeadline(target);
    collect(target, headline);
    setShownDate(target);
    setFresh(true);
    setPrinting(false);
    if (soundOn) {
      // 영수증이 밀려 나오는 모션(FEED_MS) 동안 한 칸씩 소리를 내고, 끝나면 뜯김 → 벨 → 도장 순서로 이어 간다.
      // 모션을 줄인 설정이면 영수증이 바로 나타나므로 소리도 짧게(뜯김·벨·도장만) 낸다.
      const feed = reducedMotion() ? 0 : FEED_MS;
      if (feed) printerSound.feed(feed, FEED_STEPS);
      timers.current.push(
        window.setTimeout(() => { printerSound.motorOff(); printerSound.tear(); }, feed),
        window.setTimeout(() => printerSound.ding(), feed + 140),
        window.setTimeout(() => printerSound.stamp(), feed + 420),
      );
    }
    // 연대 도장이 이번 장으로 완성되면, 영수증에 도장이 찍히고 잠시 뒤 큰 연출을 보여 준다.
    if (completed) {
      timers.current.push(window.setTimeout(() => { setCelebrate(completed); if (soundOn) printerSound.fanfare(); }, (reducedMotion() ? 0 : FEED_MS) + 1500));
    }
    requestAnimationFrame(() => stage.current?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }));
  }

  function surprise() {
    const target = randomDay(today, list.map(receipt => receipt.date));
    setPicked(target);
    void print(target);
  }

  function reopen(target: string) {
    setPicked(target);
    void print(target);
    document.getElementById(`${id}-machine`)?.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  return <section className={styles.studio} aria-labelledby={`${id}-title`}>
    <InkFilter />
    <div id={`${id}-machine`} className={styles.machine} data-clarity-mask="true">
      <div className={styles.controls}>
        <div className={styles.head}>
          <p className={styles.eyebrow}>TIME RECEIPT</p>
          <button type="button" className={styles.sound} aria-pressed={soundOn} onClick={() => { setSoundOn(!soundOn); if (!soundOn) printerSound.unlock(); }}>
            소리 {soundOn ? '켜짐' : '꺼짐'}
          </button>
        </div>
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
        <div className={styles.printer} aria-hidden="true" data-busy={printing || undefined}>
          <span className={styles.printerName}>AI LENS TIME PRINTER</span>
          <span className={styles.led} />
        </div>
        <div className={styles.slot} aria-hidden="true" />
        <div className={styles.paper}>
          {shown
            ? <DayReceipt key={shown.date} date={shown.date} no={shown.no} headline={shown.headline} issuedAt={shown.issuedAt} today={today} printing={fresh} />
            : printing ? <p className={styles.waiting}>그날 기사를 찾고 있어요.</p>
              : <DayReceipt date={SAMPLE_PREVIEW.date} no={SAMPLE_PREVIEW.no} today={today} sample />}
        </div>
        {shown && !printing && <div className={styles.tools}>
          <button type="button" className={styles.tool} onClick={() => void deliver('save')} disabled={!image.ready}>이미지 저장</button>
          <button type="button" className={styles.tool} onClick={() => void deliver('share')} disabled={!image.ready}>공유하기</button>
          <button type="button" className={styles.tool} onClick={printReceipt}>종이로 인쇄</button>
          <p className={styles.toolStatus} role="status">{toolStatus}</p>
        </div>}
      </div>
    </div>
    <BirthdayCollection embedded onOpen={reopen} />
    {shown && <PrintSheet date={shown.date} no={shown.no} headline={shown.headline} issuedAt={shown.issuedAt} today={today} />}
    {celebrate && <StampCelebration stamp={celebrate} onClose={() => setCelebrate(null)} />}
  </section>;
}

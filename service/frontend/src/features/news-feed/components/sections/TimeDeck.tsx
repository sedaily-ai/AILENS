'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, History, Pause, Play, Shuffle, Volume2, VolumeX } from 'lucide-react';
import { issues } from '../memory/data/dialIssues';
import styles from './TimeDeck.module.css';

type Issue = (typeof issues)[number];
export type TimeView = 'cards' | 'date' | Issue;

// 좁은 지면에서도 한 문장 전체가 읽히도록 기존 타임머신 기획의 날짜별 이야기를 줄였다.
export const cardTeasers: Record<Issue[1], string> = {
  '창간': '서울경제의 첫 1면엔 어떤 소식이 실렸을까요?',
  '경부고속도로': '서울과 부산을 잇는 고속도로가 활짝 열린 날이에요.',
  '복간': '오랫동안 멈췄던 윤전기가 다시 돌아간 아침이에요.',
  '외환위기': '구제금융 협상 타결 이튿날, 신문은 무엇을 전했을까요?',
  '한일 월드컵': '월드컵이 열린 그해 여름, 누구와 함께 응원했나요?',
  '아이폰 출시': '아이폰이 한국에 온 날, 1면엔 다른 소식이 실렸어요.',
  '평창 동계올림픽': '개막식 날 아침, 신문은 어떤 소식을 전했을까요?',
  '세계적 대유행': '출근길도 학교도 달라진 그해 봄을 기억하시나요?',
  '창간 65주년': '서울경제가 예순다섯 번째 생일을 맞은 날이에요.',
};
const symbols = ['달', '모래시계', '해'] as const;

// 종이를 밀어 넘기는 소리. 한 번의 짧은 노이즈에 세 번의 강약을 주고 재생 후 해제한다.
function swish(count: number) {
  if (!window.AudioContext) return;
  const ctx = new AudioContext();
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .14 * count), ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = (i / samples.length * count) % 1;
    samples[i] = (Math.random() - .5) * .24 * Math.sin(Math.PI * t) ** 3;
  }
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 2800;
  source.buffer = buffer;
  source.connect(filter).connect(ctx.destination);
  source.onended = () => void ctx.close();
  source.start();
}

export function CardArt({ index }: { index: number }) {
  return (
    <svg viewBox="0 0 100 150" fill="none" stroke="currentColor" strokeWidth=".85" aria-hidden>
      <rect x="5" y="5" width="90" height="140" rx="5" />
      <path d="M20 9h60q0 11 11 11v110q-11 0-11 11H20q0-11-11-11V20q11 0 11-11Z" />
      <path d="M10 10l4 1-3 3zm80 0-4 1 3 3zM10 140l4-1-3-3zm80 0-4-1 3-3Z" fill="currentColor" />
      <ellipse cx="50" cy="75" rx="35" ry="48" />
      <ellipse cx="50" cy="75" rx="31" ry="44" strokeDasharray="1 3" />
      <circle cx="50" cy="75" r="26" opacity=".65" />
      <g fill="currentColor" stroke="none">
        <path d="M50 12l2 6 9 2-9 2-2 7-2-7-9-2 9-2Zm0 109 2 7 9 2-9 2-2 6-2-6-9-2 9-2Z" />
        <path d="M27 27l1.3 4 4 1.5-4 1-1.3 5-1-5-4-1 4-1.5zm46 83 1 4 4 1.5-4 1-1 5-1-5-4-1 4-1.5Z"/>
        <circle cx="72" cy="30" r="1.5"/><circle cx="27" cy="119" r="1.5"/>
        <circle cx="50" cy="40" r="2"/><circle cx="50" cy="110" r="2"/>
      </g>
      {index === 0 && <>
        <path d="M53 56a19 19 0 1 0 14 27A20 20 0 0 1 53 56Z" fill="currentColor" />
        <path d="M61 58l2 7 6 2-6 2-2 7-2-7-6-2 6-2Z" fill="currentColor" />
        <path d="M30 86h39m-32 4h26m-19 4h12" />
      </>}
      {index === 1 && <>
        <path d="M34 55h32M34 95h32" strokeWidth="3" strokeLinecap="round" />
        <path d="M37 58q0 11 11 17-11 6-11 17h26q0-11-11-17 11-6 11-17Z" strokeWidth="1.6"/>
        <path d="M41 63h18l-9 10Zm1 26 8-5 8 5Z" fill="currentColor"/>
        <path d="M50 72v12" strokeDasharray="2 2" />
      </>}
      {index === 2 && <>
        <circle cx="50" cy="75" r="11" fill="currentColor" />
        {Array.from({ length: 16 }, (_, i) => (
          <path key={i} transform={`rotate(${i * 22.5} 50 75)`} d={i % 2 ? 'M50 61V56' : 'M50 61V52'} strokeWidth="1.7"/>
        ))}
      </>}
    </svg>
  );
}

export function TimeDeck({ date, selected, view, onPick, onBack, paused, onPause }: {
  date: string;
  selected: string;
  view: TimeView;
  onPick: (issue: Issue) => void;
  onBack: () => void;
  paused: boolean;
  onPause: () => void;
}) {
  const [hand, setHand] = useState<readonly Issue[]>([]);
  const [opened, setOpened] = useState<number[]>([]);
  const [round, setRound] = useState(0);
  const [sound, setSound] = useState(false);
  const deck = useRef<HTMLDivElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const lastCard = useRef<HTMLButtonElement | null>(null);
  const available = issues.filter(([day]) => day <= date);
  const canDeal = available.length >= 4;
  const showing = view !== 'cards';

  useEffect(() => {
    const el = deck.current;
    if (!el || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      el.setAttribute('data-dealt', '');
      observer.disconnect();
    }, { threshold: .5 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  function deal() {
    // 현재 보고 있는 날짜와 직전에 뽑은 날을 제외하고, 남은 카드 중 세 장을 중복 없이 뽑는다.
    const fresh = available.filter(([day]) => day !== selected && !opened.some(i => hand[i][0] === day));
    const pool = fresh.length >= 3 ? fresh : available.filter(([day]) => day !== selected);
    return symbols.map(() => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }

  function shuffle() {
    onBack();
    setHand(deal());
    setOpened([]);
    setRound(n => n + 1);
    if (sound) swish(3);
  }

  function goBack() {
    onBack();
    requestAnimationFrame(() => lastCard.current?.focus({ preventScroll: true }));
  }

  function pick(index: number, card: HTMLButtonElement) {
    lastCard.current = card;
    requestAnimationFrame(() => backButton.current?.focus({ preventScroll: true }));
    const cards = hand.length ? hand : deal();
    setHand(cards);
    if (!opened.includes(index)) setOpened([...opened, index]);
    onPick(cards[index]);
    if (sound) swish(1);
  }


  return (
    <div ref={deck} className={styles.deck} data-still={paused || undefined}>
      <div className={styles.tools}>
        {showing ? (
          <button ref={backButton} className={styles.backToCards} type="button" onClick={goBack}><ChevronLeft size={16} aria-hidden />카드로</button>
        ) : <strong><History size={15} aria-hidden />타임머신</strong>}
        <button type="button" disabled={!canDeal} onClick={shuffle}><Shuffle size={14} aria-hidden />다시 섞기</button>
        <button type="button" aria-label="카드 효과음" aria-pressed={sound} title={sound ? '카드 소리 끄기' : '카드 소리 켜기'}
          onClick={() => { setSound(!sound); if (!sound) swish(1); }}>
          {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
        </button>
        <button type="button" className={styles.motion} onClick={onPause}
          aria-label={paused ? '배경 움직임 재생' : '배경 움직임 멈추기'}
          title={paused ? '배경 움직임 재생' : '배경 움직임 멈추기'}>
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
      </div>
      <div className={styles.table} inert={showing} data-drawn={typeof view !== 'string' || undefined}>
        <h3>어떤 날로 떠날까요?</h3>
        <p>{opened.length === 3 ? '다시 섞으면 새로운 날이 나와요' : '카드 한 장을 뽑아 그날의 1면을 만나보세요'}</p>
        <div className={styles.hand} key={round} role="group" aria-label="시간 카드">
          {symbols.map((symbol, index) => {
            const issue = opened.includes(index) ? hand[index] : null;
            return (
              <button type="button" disabled={!canDeal} className={styles.card} key={symbol} onClick={(event) => pick(index, event.currentTarget)}
                aria-label={issue ? `${issue[0]} ${issue[1]} 다시 보기` : `${symbol} 카드 뽑기`}
                data-open={!!issue || undefined} aria-pressed={!!issue && issue[0] === selected}>
                <span className={styles.flip} aria-hidden>
                  <span className={styles.back}><CardArt index={index} /></span>
                  <span className={styles.face}>
                    {issue && <><b>{issue[0].slice(0, 4)}</b><i>{issue[0].slice(5).replace('-', ' · ')}</i><span>{issue[1]}</span></>}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

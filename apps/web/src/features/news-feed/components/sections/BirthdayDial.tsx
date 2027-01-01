'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Cake, ChevronsUpDown, Dices, Keyboard } from 'lucide-react';
import { FRONT_PAGE_RULES } from '../birthday/lib/birthdayFrontPage';
import { frontRequestDate, loadSedailyNewspaperMonth } from '../birthday/lib/birthdayNewspaper';
import { MEMORY_PATHS } from '../memory/data/memoryRoutes';
import { randomIssueDay, randomIssueMonth } from '../../lib/randomIssue';
import { yearsAgo } from '../../lib/yearsAgo';
import { PaperDateInput } from './PaperDateInput';
import { PaperDateWheel } from './PaperDateWheel';
import s from './BirthdayDial.module.css';

const WHEEL_COLORS = { bg: '#fff', ink: '#fff', inkSoft: '#fff', meta: '#e9e4da', hair: '#aeb4bb' };
const LIST_WAIT = 1500; // 그달 신문 목록을 기다리는 시간. 넘으면 일요일만 피해 고른다.

async function drawIssue(today: string): Promise<string> {
  const at = randomIssueMonth(today, Math.random());
  const late = new Promise<null>((done) => { window.setTimeout(() => done(null), LIST_WAIT); });
  const list = await Promise.race([loadSedailyNewspaperMonth(at.year, at.month), late]);
  return randomIssueDay(at, Object.keys(list?.days ?? {}), Math.random());
}

/** '내 생일 신문'의 날짜 고르기 — '다른 날짜 보기'를 누르면 열린다. 열 때마다 신문이 있는 날짜 하나를 뽑아 보여 준다. 다이얼을 굴리거나 숫자를 쳐서 바꿀 수 있다. date는 오늘 지면의 날짜. */
export function BirthdayDial({ date }: { date: string }) {
  // 서버 화면은 모두에게 같으므로 10년 전 날짜로 시작하고, 화면이 열리면 한 번 뽑는다.
  const [day, setDay] = useState(() => yearsAgo(date, 10));
  const [drawn, setDrawn] = useState(false);
  const [typing, setTyping] = useState(false);
  const [chosen, setChosen] = useState(false); // 날짜를 직접 바꾸면 '랜덤뽑기'가 아니므로 단추 이름을 바꾼다.
  const touched = useRef(false); // 뽑는 사이에 먼저 고른 날짜는 덮어쓰지 않는다.
  useEffect(() => {
    let alive = true;
    void drawIssue(date).then((picked) => {
      if (!alive || touched.current) return;
      setDay(picked);
      setDrawn(true);
    });
    return () => { alive = false; };
  }, [date]);

  const touch = () => { touched.current = true; };
  const choose = (picked: string) => { if (picked !== day) setChosen(true); setDay(picked); };
  // 일요일은 신문이 없어 다음 날 신문으로 간다. 그날이 아직 오지 않았으면 고른 날짜를 그대로 넘긴다.
  const issue = frontRequestDate(day);
  return (
    <div className={s.root} role="group" aria-label="신문 날짜 고르기">
      <Image src="/timemachine/story-art/birthday-night.webp" alt="" fill sizes="(max-width: 1099px) 100vw, 420px" className={s.art} />
      <div className={s.party} aria-hidden>
        {(['yellow', 'pink', 'green'] as const).map((color) => (
          <span key={color} className={`${s.balloon} ${s[color]}`}><Image src={`/timemachine/story-art/birthday-${color}.webp`} alt="" width={132} height={322} unoptimized /></span>
        ))}
        <Image src="/timemachine/story-art/birthday-news.webp" alt="" width={152} height={180} unoptimized className={s.news} />
        <Image src="/timemachine/story-art/birthday-cake.webp" alt="" width={192} height={204} unoptimized className={s.cake} />
        <Image src="/timemachine/story-art/birthday-gift.webp" alt="" width={144} height={148} unoptimized className={s.gift} />
      </div>
      <div className={s.head}>
        <strong><Cake size={17} aria-hidden />날짜 고르기</strong>
        <button type="button" onClick={() => { touch(); setTyping(!typing); }}>
          {typing ? <><ChevronsUpDown size={14} aria-hidden />다이얼로 선택</> : <><Keyboard size={15} aria-hidden />숫자로 입력</>}
        </button>
        <Link href={`${MEMORY_PATHS.result}#date=${issue > date ? day : issue}`} prefetch={false}>{chosen ? '생일 신문 보기' : <><Dices size={16} aria-hidden />랜덤뽑기</>}</Link>
      </div>
      <p>내가 태어난 날 세상에는 어떤 일이 일어났을까요?</p>
      <div className={s.date} onPointerDown={touch} onWheel={touch} onKeyDown={touch}>
        {typing
          ? <PaperDateInput value={day} first={FRONT_PAGE_RULES.founded} last={date} action="적용" onValid={choose}
              onApply={(picked) => { choose(picked); setTyping(false); }} onCancel={() => setTyping(false)} />
          : <PaperDateWheel key={drawn ? 'drawn' : 'first'} value={day} first={FRONT_PAGE_RULES.founded} last={date} onChange={choose} colors={WHEEL_COLORS} intro={drawn} />}
      </div>
    </div>
  );
}

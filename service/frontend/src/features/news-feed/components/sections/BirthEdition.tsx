'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Check, Keyboard, ChevronsUpDown, Dices, Headphones, Square, X } from 'lucide-react';
import { designs, EditorPortrait } from '@/entities/editor';
import { SITE_URL } from '@/shared/constants/site';
import { FRONT_PAGE_RULES, useFrontPage, weekdayOf } from '../birthday/lib/birthdayFrontPage';
import { loadSedailyNewspaperMonth, newspaperImageUrl } from '../birthday/lib/birthdayNewspaper';
import { birthStories, narrators } from '../../lib/birthEdition';
import type { LensId } from '../../lib/paperLenses';
import { BirthdayPortrait } from './BirthdayPortrait';
import { useBirthdayToday } from '../birthday/lib/useBirthdayToday';
import { PaperDateWheel } from './PaperDateWheel';
import { PaperDateInput } from './PaperDateInput';
import paper from './PaperTimeMachine.module.css';
import s from './BirthEdition.module.css';

const ids = Object.keys(narrators) as LensId[];
function label(iso: string) {
  const [year, month, day] = iso.split('-').map(Number);
  return `${year}년 ${month}월 ${day}일 ${weekdayOf(iso)}요일`;
}

function Listen({ text }: { text: string }) {
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  function stop() {
    if (!current.current) return;
    current.current = null;
    window.speechSynthesis.cancel();
  }
  useEffect(() => () => stop(), []);
  function speak() {
    if (playing) { stop(); setPlaying(false); return; }
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) { setError(true); return; }
    const voice = new SpeechSynthesisUtterance(text);
    voice.lang = 'ko-KR';
    voice.rate = .95;
    current.current = voice;
    voice.onend = voice.onerror = (event: SpeechSynthesisEvent) => {
      if (current.current !== voice) return;
      current.current = null;
      setPlaying(false);
      if (event.type === 'error') setError(true);
    };
    setPlaying(true);
    window.speechSynthesis.speak(voice);
  }
  return error ? <small role="status">이 기기에서 한국어 음성을 재생할 수 없어요.</small> :
    <button type="button" onClick={speak}>{playing ? <Square size={14}/> : <Headphones size={16}/>}{playing ? '멈추기' : '기기 음성으로 듣기'}</button>;
}

function Reading({ date, id }: { date: string; id: LensId }) {
  const { state, retry } = useFrontPage(date);
  const [index, setIndex] = useState(0);
  const [missing, setMissing] = useState(false);
  if (!state || state.status === 'loading') return <p role="status">서울경제 보관본에서 그날의 신문을 찾고 있어요…</p>;
  if (state.status === 'notice') return <p role="status">1980년 11월 26일부터 1988년 7월 31일까지 서울경제가 발행을 쉬었어요. 다른 날짜를 골라 주세요.</p>;
  if (state.status === 'error') return <p role="alert">신문을 불러오지 못했어요. <button type="button" onClick={retry}>다시 시도</button></p>;
  const data = state.status === 'ok' ? state.data : null;
  const shown = data?.shown_date || date;
  const stories = birthStories(data?.articles ?? [], id);
  const story = stories[index];
  const href = '/timemachine/result#date=' + date;
  return <>
    {shown !== date && <p className={s.notice}>{data?.reason === 'sunday' ? '생일이 신문을 쉬는 일요일이라' : '생일 당일 기사 자료가 없어'} {label(shown)}자 기사를 골랐어요.</p>}
    <div className={s.spread}>
      {!missing && <Link href={href} prefetch={false} className={s.photo}>
        <Image src={SITE_URL + newspaperImageUrl(shown)} alt={label(shown) + ' 서울경제 지면 보기'} width={140} height={196} onError={() => setMissing(true)} />
      </Link>}
      <div className={s.story} key={index} aria-live="polite">
        <small>서울경제 · {shown.replaceAll('-', '.')} {data?.source === 'sedaily_archive' ? '1면' : data ? '기사 보관본' : '지면'}</small>
        {story ? <>
          <h3>{story.title}</h3>
          {story.excerpt && <blockquote>{story.excerpt}</blockquote>}
        </> : <p>{missing ? '이날은 보관된 기사와 지면을 찾지 못했어요.' : '기사 본문이 없어 해설은 준비하지 못했어요. 그날의 기록을 살펴보세요.'}</p>}
      </div>
    </div>
    {story && <>
      <div className={s.note}>
        <b>{narrators[id][0]}의 한마디</b>
        <p>{story.comment}</p>
      </div>
      <div className={s.controls}>
        <Listen key={index} text={`${label(shown)}, 서울경제. ${story.title}. ${story.excerpt} ${story.comment}`} />
        {stories.length > 1 && <button type="button" onClick={() => setIndex((index + 1) % stories.length)}>
          {index + 1} / {stories.length} · {index + 1 === stories.length ? '처음 기사' : '다음 기사'} <ArrowRight size={15} />
        </button>}
      </div>
    </>}
    <Link className={s.open} prefetch={false} href={href}>그날의 기록 더 보기 <ArrowRight size={17} /></Link>
  </>;
}

export default function BirthEdition({ home, onClose }: { home: string | null; onClose: () => void }) {
  const last = useBirthdayToday();
  const [id, setId] = useState<LensId>(() => ids.find(key => key === home) ?? 'haeun');
  const [chosen, setChosen] = useState('1995-03-07');
  const [typing, setTyping] = useState(false);
  const [drawn, setDrawn] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reading, setReading] = useState(false);
  const date = drawn || chosen;
  const request = useRef(0);
  useEffect(() => () => { request.current++; }, []);

  function openDate(iso: string) {
    request.current++;
    setBusy(false);
    setChosen(iso);
    setDrawn('');
    setFailed(false);
    setReading(true);
  }

  async function draw() {
    const token = ++request.current;
    setFailed(false);
    setBusy(true);
    // 월별 파일에서 기사 제목이 실제로 있는 날만 뽑는다. 선택한 생일은 별도로 유지한다.
    const start = 1990;
    const end = Number(last.slice(0, 4));
    for (let attempt = 0; attempt < 3; attempt++) {
      const year = start + Math.floor(Math.random() * (end - start));
      const month = 1 + Math.floor(Math.random() * 12);
      const file = await loadSedailyNewspaperMonth(year, month);
      if (token !== request.current) return;
      const days = Object.entries(file?.days ?? {}).filter(([day, rows]) =>
        day !== date && day < last && rows.some(row => row.title.trim() && !/^\[(광고|사진)\]/.test(row.title.trim())));
      if (!days.length) continue;
      setDrawn(days[Math.floor(Math.random() * days.length)][0]);
      setReading(true);
      setBusy(false);
      return;
    }
    setBusy(false);
    setFailed(true);
  }

  const randomButton = <button type="button" className={s.random} onClick={draw} disabled={busy}>
    <Dices size={17} aria-hidden />{busy ? '뽑는 중…' : drawn ? '다시 뽑기' : '랜덤 뽑기'}
  </button>;
  const ref = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => { dialog.close(); document.body.style.overflow = overflow; };
  }, []);
  useLayoutEffect(() => {
    if (reading) title.current?.focus({ preventScroll: true });
    ref.current?.scrollTo(0, 0);
  }, [reading, drawn]);

  const greetings = {
    haeun: <>당신이 태어난 날,<br/>누가 1면에 올랐을까요?</>,
    mincheol: <>태어난 날의 세상,<br/>숫자로 풀어 볼까요?</>,
    junseo: <>그날의 뉴스가<br/>무엇을 바꿨을까요?</>,
    soyul: <>당신의 첫날,<br/>어떤 아침이었을까요?</>,
  };
  return createPortal(
    <dialog ref={ref} className={s.dialog} aria-labelledby="birth-title" onCancel={e => { e.preventDefault(); onClose(); }}
      onClick={e => { if (e.target === ref.current) onClose(); }}>
      <div className={s.sheet} data-reading={reading} style={{ '--tint': designs[id].tint, '--glow': designs[id].accent } as CSSProperties}>
        <div className={s.hero} data-reading={reading}>
          <BirthdayPortrait id={id} />
          <button className={s.close} type="button" aria-label="닫기" onClick={onClose}><X size={21}/></button>
          <span>✦　서울경제　·　{drawn ? '랜덤 시간 여행' : '생일 특별판'}</span>
          <h2 id="birth-title" ref={title} tabIndex={-1}>{reading ? <>{label(date).split('년 ')[0]}년<br/>{label(date).split('년 ')[1]}</> : greetings[id]}</h2>
          {!reading && <div className={s.byline} aria-live="polite">{narrators[id][0]} {designs[id].name} <span>· {narrators[id][1]}</span></div>}
          {reading && <button type="button" onClick={() => { request.current++; setBusy(false); setFailed(false); setDrawn(''); setReading(false); }}>날짜 바꾸기</button>}
        </div>
        <div className={s.body}>
          <p className={s.prompt}>{reading ? '다른 시선으로도 읽어 보세요' : '누구와 함께 떠날까요?'}</p>
          <div className={s.cast} role="group" aria-label="에디터 선택">
            {ids.map(key => <button type="button" key={key} aria-pressed={key === id} onClick={() => setId(key)}>
              <EditorPortrait editorId={key} src={`/characters/${key}.webp`} active={key === id} size={120} />
              {key === id && <Check size={16} aria-hidden/>}
              <span><b>{designs[key].name}</b><em>{narrators[key][0]}</em></span>
            </button>)}
          </div>
          {failed && <p className={s.error} role="alert">신문을 찾지 못했어요. 잠시 후 다시 뽑아 주세요.</p>}
          {reading ? <>
            <Reading key={id + date} date={date} id={id} />
            {randomButton}
          </> :
            <div className={`${paper.panel} ${s.ticket}`}>
              <div className={s.mode}>
                <b>태어난 날짜</b>
                <button type="button" onClick={() => setTyping(!typing)}>
                  {typing ? <><ChevronsUpDown size={16}/>다이얼로 선택</> : <><Keyboard size={16}/>숫자로 입력</>}
                </button>
              </div>
              {typing ? <PaperDateInput value={chosen} first={FRONT_PAGE_RULES.founded} last={last} onCancel={onClose}
                onValid={setChosen} action="내 생일 신문 펼치기" onApply={openDate} /> :
                <form onSubmit={event => { event.preventDefault(); openDate(chosen); }}>
                  <PaperDateWheel value={chosen} first={FRONT_PAGE_RULES.founded} last={last} onChange={setChosen}
                    colors={{ bg: '#fffcf5', ink: '#292131', inkSoft: '#40394b', meta: '#706778', hair: '#cfc5b2' }} />
                  <button type="submit"><span>{weekdayOf(chosen)}요일</span>내 생일 신문 펼치기 <ArrowRight size={16}/></button>
                </form>}
              <div className={s.drawRow}><small>날짜 없이 떠나볼까요?</small>{randomButton}</div>
            </div>}
        </div>
      </div>
    </dialog>, document.body,
  );
}

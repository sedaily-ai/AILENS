'use client';

import { PaperMuseum } from './PaperMuseum';
import { Fragment, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowDown, Bookmark, Check, PenLine, X, ZoomIn } from 'lucide-react';
import { newspaperPreviewUrl } from '../birthday/lib/birthdayNewspaper';
import { ITEM_PRICES, itemMultiples, itemValue } from '../birthday/lib/birthdayItemPrices';
import { eves } from './data/christmas';
import { useDrawer } from './lib/memoryStore';
import { useVaultNotes } from './lib/vaultNotes';
import { VaultNoteEditor } from './VaultNoteEditor';
import { PriceIcon } from './PriceIcon';
import { WinterLunch } from './WinterLunch';
import s from './christmas.module.css';

function priceChange(multiple: number) {
  if (Math.abs(multiple - 1) >= 0.1) return itemValue(multiple).text;
  const change = Math.round((multiple - 1) * 100);
  return change === 0 ? '변동 없음' : Math.abs(change) + (change > 0 ? '% 상승' : '% 하락');
}

export function ChristmasRoom({ born }: { born: number | null }) {
  const [index, select] = useState(0);
  const reader = useRef<HTMLElement>(null);
  const timeline = useRef<HTMLElement>(null);
  const go = (i: number) => {
    reader.current?.querySelectorAll('article')[i]?.scrollIntoView({ block: 'start' });
  };
  useEffect(() => {
    const chapters = reader.current?.querySelectorAll('article');
    if (!chapters) return;
    // 연도 사이의 물가 코너는 명동 이야기의 일부로 읽는다.
    let frame = 0;
    const update = () => {
      frame = 0;
      const cursor = window.innerHeight * 0.4;
      const tops = Array.from(chapters, chapter => chapter.getBoundingClientRect().top);
      let current = 0;
      while (current < tops.length - 1 && tops[current + 1] <= cursor) current++;
      const distance = tops[current + 1] - tops[current];
      const fraction = distance > 0 ? Math.max(0, (cursor - tops[current]) / distance) : 0;
      const progress = (current + fraction) / (tops.length - 1);
      timeline.current?.style.setProperty('--progress', String(progress));
      select(current);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return <main className={s.page}>
    <header className={s.header}>
      <Link href="/timemachine/collections"><ArrowLeft size={17}/> 컬렉션</Link>
      <Link href="/timemachine">서울경제</Link>
      <Link href="/timemachine/my">내 보관함</Link>
    </header>
    <section className={s.hero}>
      <div className={s.cover} aria-hidden="true"><i/></div>
      <div className={s.inner}>
        <div className={s.intro}>
          <small>SEOUL ECONOMIC DAILY　 /　 12.24</small>
          <h1>우리가 기억하는<br/><em>크리스마스</em></h1>
          <p>명동에서 만나자는 약속, 거리에서 듣던 합창.<br/>1965년부터 2025년까지, 일곱 번의 이브를 펼칩니다.</p>
          <button onClick={() => go(0)}>첫 번째 이브로 <ArrowDown size={18}/></button>
        </div>
      </div>
    </section>
    <PaperMuseum topic="cur-christmas" />
    <section ref={reader} className={s.reader} aria-label="성탄 전야의 기록">
      <nav ref={timeline} aria-label="12월 24일 지면 선택">
        {eves.map((eve, i) => <button key={eve.year} aria-current={index === i ? 'step' : undefined} data-past={i < index} onClick={() => go(i)}>{eve.year}</button>)}
      </nav>
      <div>
        {eves.map((eve, i) => <Fragment key={eve.year}>
          <ChristmasChapter index={i} born={born}/>
          {eve.year === '1995' && <ChristmasPrices/>}
        </Fragment>)}
      </div>
    </section>
    <footer className={s.finale}>
      <h2>당신의 크리스마스는<br/>어떤 장면으로 남았나요?</h2>
      <Link href="/timemachine/my">내 보관함 열기 →</Link>
      <Link href="/timemachine/collections">다른 주제 보기</Link>
      <p className={s.credit}>배경은 AI로 그린 삽화입니다. 신문은 해당 날짜의 서울경제 1면입니다.</p>
    </footer>
  </main>;
}

function ChristmasPrices() {
  const [year, setYear] = useState('1995');
  const prices = itemMultiples(year + '-12-24');
  if (!prices.length) return null;
  return (
    <section className={s.ticket}>
        <WinterLunch/>
        <div className={s.outing}><small>서울　 /　 생활 물가</small><h3>버스 타고 시내로, <br/>짜장면 한 그릇씩</h3></div>
        <div>
          <b><select aria-label="물가 비교 연도" value={year} onChange={event => setYear(event.target.value)}>
            {eves.slice(1).map(eve => <option key={eve.year} value={eve.year}>{eve.year}년</option>)}
          </select> 평균과 비교한 {ITEM_PRICES.now.replace('-0', '-').replace('-', '년 ')}월 물가지수</b>
          {prices.map(item => <div key={item.id}><PriceIcon id={item.id}/><span>{item.name}</span><i/>{priceChange(item.multiple)}</div>)}
          <small>출처　{ITEM_PRICES.source} · {ITEM_PRICES.table}</small>
        </div>
      </section>
  );
}

function ChristmasChapter({ index, born }: { index: number; born: number | null }) {
  const [editing, edit] = useState(false);
  const [zoomed, zoom] = useState(false);
  const [full, setFull] = useState(false);
  const viewer = useRef<HTMLDialogElement>(null);
  const { items, save } = useDrawer();
  const { notes, setNote } = useVaultNotes();
  const { year, title, text, caption, crop: [x, y, w, h] } = eves[index];
  const date = year + '-12-24';
  const image = newspaperPreviewUrl(date);
  const saved = items.find(item => item.original && item.date === date);
  const note = saved && notes[saved.id];
  const age = born ? Number(year) - born : null;
  // 지면 너비를 기준으로 저장한 원본 좌표를 그대로 따라간다.
  const focus = {
    left: x / 1024 * 100 + '%', marginTop: y / 1024 * 100 + '%',
    width: w / 1024 * 100 + '%', aspectRatio: w + '/' + h,
  };
  useEffect(() => {
    const dialog = viewer.current;
    if (!dialog?.open) return;
    const marker = dialog.querySelector('i');
    if (marker && zoomed) marker.scrollIntoView({ block: 'center', inline: 'center' });
    else dialog.scrollTo(0, 0);
  }, [zoomed]);

  const keep = () => {
    if (saved) return saved;
    const added = save({ date, original: true, headline: '크리스마스 · ' + title, story: '', visibility: 'private', createdAt: new Date().toISOString(), photo: null });
    setFull(!added);
    return added;
  };
  return <>
      <article className={s.spread} data-year={year} aria-label={year + '년 크리스마스이브'}>
        <figure aria-label={caption}>
          <button className={s.paper} aria-label={year + '년 서울경제 1면 확대'} onClick={() => viewer.current?.showModal()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img loading={index === 0 ? 'eager' : 'lazy'} src={image} alt={year + '년 12월 24일 서울경제 1면'}/>
            <i aria-hidden="true" style={focus}/>
          </button>
          <figcaption>서울경제 {year}.12.24　·　1면</figcaption>
        </figure>
        <div className={s.story}>
          <small>0{index + 1} / 0{eves.length}　 ·　 {year}. 12. 24{age !== null && age >= 0 && '　 ·　 그해 ' + age + '세'}</small>
          <h2>{title}</h2>
          <p>{text}</p>
          <div className={s.links}>
            <button onClick={() => { viewer.current?.showModal(); zoom(true); }}><ZoomIn size={16}/> 표시한 곳 확대</button>
            <Link href={'/timemachine/result#date=' + date}>그날 기사 보기 ↗</Link>
          </div>
          <div className={s.actions}>
            {saved ? <Link href={'/timemachine/my#issue=' + encodeURIComponent(saved.id)}><Check size={16}/>내 보관함에서 보기</Link>
              : <button onClick={keep}><Bookmark size={16}/>지면 담기</button>}
            <button onClick={() => edit(true)}><PenLine size={16}/>{note ? '기억 고치기' : '기억 남기기'}</button>
          </div>
          {full && <p role="alert">보관함이 가득 찼어요. 한 장을 비우고 다시 담아 주세요.</p>}
          {note?.line && <blockquote>{note.line}</blockquote>}
          {index === 0 && <div className={s.hint}>기억을 저장하면 사진과 글이 이 기기의 보관함에 지면과 함께 남아요.</div>}
        </div>
      </article>
    <dialog ref={viewer} onClose={() => { zoom(false); viewer.current?.scrollTo(0, 0); }} className={s.viewer} aria-label={year+'년 성탄 전야 서울경제 1면'}>
      <button onClick={() => viewer.current?.close()} aria-label="지면 닫기"><X/></button>
      <button className={s.sheet} data-zoom={zoomed}
        style={zoomed ? { width: `min(1024px, ${91 * 1024 / w}vw)` } : undefined}
        onClick={() => zoom(!zoomed)} aria-label={zoomed ? '전체 지면으로 축소' : '표시한 곳 확대'}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt={year+'년 12월 24일 서울경제 1면'}/>
        <i aria-hidden="true" style={focus}/>
      </button>
    </dialog>
    {editing && <VaultNoteEditor date={date} note={note} onClose={() => edit(false)} onSave={value => {
      if (!value && !saved) return;
      const entry = keep();
      if (entry) setNote(entry.id, value);
    }}/>}
  </>;
}

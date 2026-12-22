'use client';
import { PaperMuseum } from './PaperMuseum';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowLeft, Check, Plus } from 'lucide-react';
import { newspaperPreviewUrl } from '../birthday/lib/birthdayNewspaper';
import { CurationArt, CurationArtDefs } from './CurationArt';
import { curations, type Curation } from './data/curations';
import { useCurationProfile } from './lib/curationProfile';
import { useDrawer } from './lib/memoryStore';
import { DramaRoom } from './DramaRoom';
import { VenueRoom } from './VenueRoom';
import { ChristmasRoom } from './ChristmasRoom';
import r from './topicRoom.module.css';

const dot = (iso: string) => iso.replaceAll('-', '.');
/** 시대감 — 지면 연대에 따라 방의 종이색이 천천히 바뀐다(오래될수록 누렇게). */
const eraTone = (iso: string) => { const y = Number(iso.slice(0, 4)); return y < 1980 ? '#ece0c8' : y < 2000 ? '#efe7d8' : '#f3efe7'; };
const KIND = { change: '시대 순', yearly: '해마다 같은 날' } as const;

/** 주제의 방 — 주제 하나의 지면을 긴 스크롤로 한 장씩 넘겨 보는 화면. */
export function TopicRoom({ id }: { id: string }) {
  const item = curations.find(entry => entry.id === id);
  const profile = useCurationProfile();
  const { items, save, remove } = useDrawer();
  const [active, setActive] = useState(0);
  const chapters = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.i)); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    chapters.current.forEach(el => el && io.observe(el));
    return () => io.disconnect();
  }, [id]);

  if (!item) return <main className={r.missing}><p>찾는 주제가 없어요.</p><Link href="/timemachine">타임머신으로 돌아가기</Link></main>;

  const born = profile?.born ?? null;
  if (item.id === 'cur-drama') return <DramaRoom item={item} born={born} />;
  if (item.interest === 'movies' || item.interest === 'baseball') return <VenueRoom key={id} item={item} born={born} />;
  if (id === 'cur-christmas') return <ChristmasRoom born={born} />;
  const first = item.days[0];
  const last = item.days[item.days.length - 1];
  const title = born && item.kind === 'yearly' ? `${born}년생의 ${item.title.replace(/는 어땠을까$/, '')}` : item.title;
  const others = curations.filter(entry => entry.id !== item.id && !entry.team && (entry.interest === item.interest || entry.category === item.category)).slice(0, 3);
  const more = others.length < 3 ? [...others, ...curations.filter(entry => entry.id !== item.id && !entry.team && !others.includes(entry)).slice(0, 3 - others.length)] : others;
  const saved = (day: string) => items.find(entry => entry.date === day && entry.original);
  const toggle = (day: string) => {
    const found = saved(day);
    if (found) { remove(found.id); return; }
    save({ date: day, original: true, headline: `${item.title} · ${dot(day)}`, story: '', visibility: 'private', createdAt: new Date().toISOString(), photo: null });
  };
  const savedCount = item.days.filter(day => saved(day)).length;
  const jump = (i: number) => chapters.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  return <main className={r.root} style={{ '--tone': eraTone(item.days[active] ?? first) } as React.CSSProperties}>
    <CurationArtDefs />
    <div className={r.progress} aria-hidden="true"><i style={{ width: `${((active + 1) / item.days.length) * 100}%` }} /></div>
    <header className={r.bar}>
      <Link href="/timemachine" className={r.back}><ArrowLeft size={16} /> 타임머신</Link>
      <span className={r.barTitle}>{title}</span>
      <Link href="/timemachine/collections" className={r.barLink}>다른 주제</Link>
    </header>

    <section className={r.hero}>
      <div className={r.heroArt}><CurationArt interest={item.interest} label={`${KIND[item.kind]} · ${item.days.length}장`} mark={`${first.slice(0, 4)}→${last.slice(0, 4)}`} /></div>
      <div className={r.heroText}>
        <span className={r.kicker}>서울경제 큐레이션 · {first.slice(0, 4)}–{last.slice(0, 4)}</span>
        <h1>{title}</h1>
        <p className={r.blurb}>{item.blurb}</p>
        {item.insight && <blockquote className={r.quote}>{item.insight}</blockquote>}
        <a href="#museum" className={r.down}><ArrowDown size={16} /> 지면박물관과 그날의 신문 보기</a>
      </div>
    </section>

    <PaperMuseum topic={id} />
    <nav className={r.rail} aria-label="지면 연도">
      {item.days.map((day, i) => <button key={day} type="button" aria-current={i === active} onClick={() => jump(i)}><i />{day.slice(0, 4)}</button>)}
    </nav>

    {item.days.map((day, i) => {
      const age = born ? Number(day.slice(0, 4)) - born : null;
      const isSaved = Boolean(saved(day));
      return <section key={day} ref={el => { chapters.current[i] = el; }} data-i={i} className={r.chapter} aria-label={`${dot(day)} 지면`}>
        <div className={r.copy}>
          <span className={r.count}>{String(i + 1).padStart(2, '0')} / {String(item.days.length).padStart(2, '0')}</span>
          <time className={r.date} dateTime={day}>{dot(day)}</time>
          {age !== null && <span className={r.age}>{age >= 0 ? `그때 당신은 ${age}살` : `당신이 태어나기 ${-age}년 전`}</span>}
          <p className={r.note}>{item.notes?.[i] ?? `${dot(day)}의 서울경제 1면`}</p>
          <div className={r.actions}>
            <button type="button" className={isSaved ? r.saved : r.save} onClick={() => toggle(day)}>{isSaved ? <><Check size={15} /> 담았어요</> : <><Plus size={15} /> 보관함에 담기</>}</button>
            <Link href={`/timemachine/result#date=${day}`} className={r.read}>그날 기사 보기</Link>
          </div>
        </div>
        <Link href={`/timemachine/result#date=${day}`} className={r.paper} aria-label={`${dot(day)} 지면 크게 보기`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={newspaperPreviewUrl(day)} alt={`${dot(day)} 서울경제 1면`} loading={i < 2 ? 'eager' : 'lazy'} />
          <i className={r.grain} aria-hidden="true" />
        </Link>
      </section>;
    })}

    <section className={r.end}>
      <span className={r.kicker}>이 주제를 다 넘겼어요</span>
      <h2>{savedCount ? `${savedCount}장을 당신의 보관함에 담았어요` : '마음에 남는 날이 있었나요?'}</h2>
      <p>담은 지면에는 그날의 기억을 한 줄 남길 수 있어요.</p>
      <div className={r.endActions}>
        <Link href="/timemachine/my" className={r.save}>내 보관함 열기</Link>
        <Link href="/timemachine" className={r.read}>다이얼로 돌아가기</Link>
      </div>
      <h3 className={r.nextTitle}>이어서 펼쳐 볼 주제</h3>
      <ul className={r.next}>
        {more.map((entry: Curation) => <li key={entry.id}><Link href={`/timemachine/topic/${entry.id}`}>
          <span className={r.nextArt}><CurationArt interest={entry.interest} label={entry.days[0].slice(0, 4) + '→'} mark={`${entry.days.length}장`} /></span>
          <strong>{entry.title}</strong>
        </Link></li>)}
      </ul>
      <p className={r.fine}>날짜와 설명은 편집팀이 확인하고 있어요</p>
    </section>
  </main>;
}

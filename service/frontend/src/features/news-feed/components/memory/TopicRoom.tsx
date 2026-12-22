'use client';
import { PaperMuseum } from './PaperMuseum';
import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ArrowLeft, Check, Plus } from 'lucide-react';
import { TopicStories } from './TopicStories';
import { CurationArt, CurationArtDefs } from './CurationArt';
import { curations, type Curation } from './data/curations';
import { useCurationProfile } from './lib/curationProfile';
import { useDrawer } from './lib/memoryStore';
import { DramaRoom } from './DramaRoom';
import { VenueRoom } from './VenueRoom';
import { ChristmasRoom } from './ChristmasRoom';
import { SnackStories } from './SnackStories';
import r from './topicRoom.module.css';

const dot = (iso: string) => iso.replaceAll('-', '.');
function subscribeToHash(update: () => void) {
  window.addEventListener('hashchange', update);
  return () => window.removeEventListener('hashchange', update);
}

const sceneLabels: Record<string, string> = {
  movies: '극장 들어가기',
  baseball: '야구장 들어가기',
  drama: '거실 TV 켜기',
  christmas: '크리스마스이브 둘러보기',
};

export function TopicRoom({ id }: { id: string }) {
  const item = curations.find(entry => entry.id === id);
  const profile = useCurationProfile();
  const { items, save, remove } = useDrawer();
  const scene = useSyncExternalStore(subscribeToHash, () => window.location.hash === '#scene', () => false);
  if (!item) return <main className={r.missing}><p>찾는 주제가 없어요.</p><Link href="/timemachine">타임머신으로 돌아가기</Link></main>;

  const born = profile?.born ?? null;
  if (scene && item.id === 'cur-drama') return <DramaRoom item={item} born={born} />;
  if (scene && (item.interest === 'movies' || item.interest === 'baseball')) return <VenueRoom key={id} item={item} born={born} />;
  if (scene && id === 'cur-christmas') return <ChristmasRoom born={born} />;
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
  const Stories = item.id === 'cur-snack' ? SnackStories : TopicStories;
  return <main className={r.root} id="scene">
    <CurationArtDefs />
    <header className={r.bar}>
      <Link href="/timemachine" className={r.back}><ArrowLeft size={16} /> 타임머신</Link>
      <span className={r.barTitle}>{title}</span>
      <Link href="/timemachine/collections" className={r.barLink}>다른 주제</Link>
    </header>

    <Stories item={item} key={id}>
      {sceneLabels[item.interest] && <a href="#scene" className={r.visit}>{sceneLabels[item.interest]} <ArrowUpRight size={17} /></a>}
      <details id={item.id === 'cur-snack' ? 'snack-papers' : 'papers'} className={r.papers}>
        <summary>함께 볼 신문 {item.days.length}장</summary>
        {item.days.map((day, i) => {
          const isSaved = Boolean(saved(day));
          const age = born ? Number(day.slice(0, 4)) - born : null;
          return <div key={day}>
            <Link href={`/timemachine/result#date=${day}`} prefetch={false}>
              <time dateTime={day}>{dot(day)}</time>
              {age !== null && (age >= 0 ? ` · 당시 ${age}살` : ` · 태어나기 ${-age}년 전`)}
              <span>{item.notes?.[i]}</span>
            </Link>
            <button type="button" aria-pressed={isSaved} aria-label={`${dot(day)} 지면 보관`} onClick={() => toggle(day)}>
              {isSaved ? <Check size={16} /> : <Plus size={16} />}{isSaved ? '담음' : '담기'}
            </button>
          </div>;
        })}
      </details>
    </Stories>
    <PaperMuseum topic={id} />

    <section className={r.end}>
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
      <p className={r.fine}>연도별 신문의 날짜와 설명은 편집팀이 확인하고 있어요.</p>
    </section>
  </main>;
}

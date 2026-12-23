'use client';
import { topicTheme } from './data/topicThemes';
import { useSyncExternalStore, type CSSProperties } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Check, Plus } from 'lucide-react';
import { TopicStories } from './TopicStories';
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
  const theme = topicTheme(item);
  const colors = { '--accent': theme.ink, '--paper': theme.paper } as CSSProperties;
  return <main className={r.root} id="scene" data-setting={theme.scene} style={colors}>
    <header className={r.bar}>
      <Link href="/timemachine" className={r.back}><ArrowLeft size={16} /> 타임머신</Link>
      <span className={r.barTitle}>{title}</span>
      <Link href="/timemachine/collections" className={r.barLink}>다른 주제</Link>
    </header>

    <Stories item={item} key={id}>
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

    <section className={r.end}>
      <h2>다음에 읽을 주제</h2>
      <ul className={r.next}>
        {more.map((entry: Curation) => <li key={entry.id}><Link href={`/timemachine/topic/${entry.id}`}>
          <strong>{entry.title}</strong><ArrowUpRight size={18} />
        </Link></li>)}
      </ul>
      <div className={r.endActions}>
        <Link href="/timemachine/my">내 보관함{savedCount > 0 && ` · 이 주제에서 ${savedCount}장 저장`}</Link>
        <Link href="/timemachine">타임머신으로 돌아가기</Link>
      </div>
      <p className={r.fine}>연도별 신문의 날짜와 설명은 편집팀이 확인하고 있어요.</p>
    </section>
  </main>;
}

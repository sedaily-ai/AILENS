import Link from 'next/link';
import { useState } from 'react';
import { Bookmark, Check } from 'lucide-react';
import { useDrawer } from './lib/memoryStore';
import { MEMORY_PATHS } from './data/memoryRoutes';
import s from './saveEdition.module.css';

export function SaveEdition({ date }: { date: string }) {
  const { items, save } = useDrawer();
  const [full, setFull] = useState(false);
  const saved = items.find(item => item.original && item.date === date);
  const label = date.replaceAll('-', '.');

  function add() {
    const added = save({
      date, original: true, headline: '서울경제 지면 · ' + date, story: '',
      visibility: 'private', createdAt: new Date().toISOString(), photo: null,
    });
    setFull(!added);
  }

  return <span className={s.control} aria-live="polite">
    {saved ? <Link href={MEMORY_PATHS.drawer + '#issue=' + encodeURIComponent(saved.id)}
      aria-label={label + ' 저장됨 · 내 보관함 보기'}><Check size={15} />내 보관함 보기</Link>
      : <button type="button" onClick={add} aria-label={label + ' 지면 저장'}>
        <Bookmark size={15} />이 지면 저장
      </button>}
    {!saved && full && <span>보관함이 가득 찼습니다. <Link href={MEMORY_PATHS.drawer}>보관함 정리</Link></span>}
  </span>;
}

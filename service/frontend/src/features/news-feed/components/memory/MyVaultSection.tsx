'use client';
import Link from 'next/link';
import { ArrowRight, ArrowUp } from 'lucide-react';
import { newspaperThumbUrl } from '../birthday/lib/birthdayNewspaper';
import { MEMORY_PATHS } from './data/memoryRoutes';
import { levelOf } from './lib/memoryModel';
import { useDrawer } from './lib/memoryStore';
import { useVaultNotes } from './lib/vaultNotes';
import { Companions } from './Companions';
import v from './vaultSection.module.css';

const koDay = (iso: string) => iso.replaceAll('-', '.');

/** 타임머신 메인 아래 미리보기 — 최근에 담은 지면 몇 장과 마이페이지로 가는 링크. */
export function MyVaultPreview() {
  const { items } = useDrawer();
  const { notes } = useVaultNotes();
  const recent = [...items].sort((x, y) => y.savedAt.localeCompare(x.savedAt)).slice(0, 4);
  const level = levelOf(items.length);
  return <div className={v.root} style={{ paddingTop: 20 }}>
    {recent.length === 0
      ? <div className={v.empty}>
        <p>아직 담은 지면이 없어요</p>
        <small>위의 연도 다이얼에서 마음에 드는 지면을 찾아 &lsquo;담기&rsquo;를 눌러 보세요.</small>
        <div className={v.emptyActions}>
          <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><ArrowUp size={16} /> 다이얼로 올라가기</button>
          <Link href={`${MEMORY_PATHS.drawer}#sample`} className={v.softLink}>예시 앨범 미리보기</Link>
        </div>
      </div>
      : <>
        <ul className={v.grid}>
          {recent.map(item => {
            const note = notes[item.id];
            return <li key={item.id}>
              <Link className={v.card} href={`${MEMORY_PATHS.drawer}#issue=${encodeURIComponent(item.id)}`} aria-label={`${koDay(item.date)} 지면 보기`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={note?.photo ?? newspaperThumbUrl(item.date)} alt="" loading="lazy" draggable={false} onError={event => { event.currentTarget.style.visibility = 'hidden'; }} />
                <span className={v.cardMeta}><b>{koDay(item.date)}</b>{note && note.people.length > 0 ? <Companions names={note.people} size={22} label={false} /> : <small>{item.original ? '지면' : '특별판'}</small>}</span>
              </Link>
            </li>;
          })}
        </ul>
        <div className={v.more}>
          <p>{level ? `수집가 Lv.${level} · ` : ''}<b>{items.length}장</b> 모았어요</p>
          <Link href={MEMORY_PATHS.drawer}>내 보관함 전체 보기 <ArrowRight size={15} /></Link>
        </div>
      </>}
  </div>;
}

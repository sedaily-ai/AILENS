'use client';

import type { MouseEvent, KeyboardEvent, ReactNode } from 'react';
import styles from './HomePaper.module.css';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { pickLensPhoto } from '@/shared/constants/lensPerspectives';
import { displayHeadline } from '@ailens/domain';
import type { CmsLens } from '@/shared/lib/api/cmsPostTypes';

// 레터·웹툰·팟캐스트·영상 바로가기. 누르면 기사 페이지가 그 형식으로 열린다.
// 형식별 내용은 기사 페이지 한 곳에서만 보여 준다(홈에서 따로 띄우던 창은 2026-12-30 없앴다).
type Format = 'letter' | 'webtoon' | 'podcast' | 'video';
const FORMATS: { id: Format; label: string; icon: ReactNode }[] = [
  { id: 'letter', label: '레터', icon: <path d="M4 5h16v14H4zM4 7l8 6 8-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /> },
  { id: 'webtoon', label: '웹툰', icon: <path d="M3 4h8v8H3zM13 4h8v5h-8zM13 11h8v9h-8zM3 14h8v6H3z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /> },
  { id: 'podcast', label: '팟캐스트', icon: <path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /> },
  { id: 'video', label: '영상', icon: <><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M10 9.5v5l4.5-2.5z" fill="currentColor" /></> },
];

/** 레터는 기사 페이지의 기본 화면이라 주소를 그대로 쓴다. */
const formatHref = (href: string, id: Format) => (id === 'letter' ? href : `${href}?format=${id}`);

/** 오늘의 1면 카드. href는 고른 형식으로 여는 기사 주소. */
export function FrontStory({ post, format, href, onOpen }: { post: CmsLens; format: number; href: string; onOpen: () => void }) {
  const preferred = FORMATS[format];
  const headline = displayHeadline(post.headline);
  if (!preferred || !post.lenses?.some((item) => item.label === preferred.label)) {
    return <Link className={styles.story} href={href} onClick={onOpen}>오늘 1면 · {headline} →</Link>;
  }
  const photo = pickLensPhoto(post);
  const action = { letter: '레터 읽기', webtoon: '웹툰 펼치기', podcast: '팟캐스트 듣기', video: '영상 재생' }[preferred.id];
  return (
    <Link className={styles.story} href={href} data-format={preferred.id} onClick={onOpen}>
      {photo && <Image src={photo} alt="" fill sizes="350px" />}
      <span className={styles.issue}><svg viewBox="0 0 24 24" aria-hidden>{preferred.icon}</svg>오늘의 1면</span>
      <strong>{headline}</strong>
      <span className={styles.start}>{action} <span aria-hidden>{preferred.id === 'podcast' || preferred.id === 'video' ? '▶' : '→'}</span></span>
    </Link>
  );
}

/** 톱기사 제목 아래의 형식 줄. */
export function FormatLinks({ href, formats }: { href: string; formats: string[] }) {
  const have = FORMATS.filter((f) => formats.includes(f.label));
  if (!have.length) return null;
  return (
    <nav className={styles.formats} aria-label="이 기사 보기">
      <span aria-hidden>이 기사 보기</span>
      {have.map((f) => (
        <Link key={f.id} href={formatHref(href, f.id)}>
          <svg viewBox="0 0 24 24" aria-hidden>{f.icon}</svg>
          {f.label}
        </Link>
      ))}
    </nav>
  );
}

/** 기사 사진 위의 형식 아이콘. 사진이 이미 기사 링크 안에 있어 링크를 겹쳐 쓸 수 없으므로 직접 이동한다. */
export function PhotoFormats({ href, formats, quiet = false }: { href: string; formats: string[]; quiet?: boolean }) {
  const router = useRouter();
  const have = FORMATS.filter((f) => formats.includes(f.label));
  if (!have.length) return null;
  const go = (e: MouseEvent | KeyboardEvent, id: Format) => {
    e.preventDefault();
    e.stopPropagation();
    const to = formatHref(href, id);
    if (e.metaKey || e.ctrlKey) window.open(to, '_blank', 'noopener');
    else router.push(to);
  };
  return (
    <span className="lv" data-quiet={quiet || undefined}>
      <span className="lv-slip">
        <span className="lv-words">
          {have.map((f) => (
            <span key={f.id} role="link" tabIndex={0} aria-label={f.label} title={f.label}
              onClick={(e) => go(e, f.id)} onKeyDown={(e) => { if (e.key === 'Enter') go(e, f.id); }}><svg viewBox="0 0 24 24" aria-hidden>{f.icon}</svg></span>
          ))}
        </span>
      </span>
    </span>
  );
}

export const ARTICLE_LENSES_CSS = `
.lv { position: absolute; inset: 0; z-index: 3; pointer-events: none; font-family: inherit; }
.lv > * { pointer-events: auto; }
/* 사진 모서리의 알약 — 어두운 반투명 바탕에 형식 아이콘 */
.lv-slip { position: absolute; left: 10px; bottom: 10px; display: flex; align-items: center; gap: 12px; padding: 5px; border-radius: 999px; background: rgba(20,16,12,.58); backdrop-filter: blur(8px); color: #fff; }
.lv-words > span:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.lv-words { display: flex; gap: 2px; }
.lv-words > span { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; cursor: pointer; color: rgba(255,255,255,.82); transition: background .2s, color .2s; }
.lv-words > span svg { width: 17px; height: 17px; }
.lv-words > span:hover { background: rgba(255,255,255,.16); }
/* 조용한 모드 — 대표 사진이 아닌 곳은 평소엔 숨어 있다가 사진에 올리거나(PC) 포커스할 때만 나타난다. 터치 기기는 올릴 수 없어 항상 보인다. */
.lv[data-quiet] .lv-slip { opacity: 0; transform: translateY(6px); pointer-events: none; transition: opacity .25s ease, transform .3s cubic-bezier(.22,1,.36,1); }
.sp-ht:hover .lv[data-quiet] .lv-slip, .lv[data-quiet]:focus-within .lv-slip { opacity: 1; transform: none; pointer-events: auto; }
@media (hover: none) { .lv[data-quiet] .lv-slip { opacity: 1; transform: none; pointer-events: auto; } }
@media (max-width: 600px) { .lv-words > span { width: 34px; height: 34px; } }
`;

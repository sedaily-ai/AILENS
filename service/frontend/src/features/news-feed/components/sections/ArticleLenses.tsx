'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import styles from './HomePaper.module.css';
import Image from 'next/image';
import Link from 'next/link';
import { pickLensPhoto } from '@/shared/constants/lensPerspectives';
import { ArticleRadio } from './ArticleRadio';
import { X } from 'lucide-react';
import { displayHeadline } from '@ailens/domain';
import { CMS_API_URL } from '@/shared/config/apiClient';
import type { CmsLens, CmsLensItem } from '@/shared/lib/api/cmsPostTypes';

// 기본 홈의 톱기사는 제목 아래 독립 버튼으로, 나머지는 기사 링크 안의 사진 위 아이콘으로 연다.
// 웹툰·팟캐스트·영상은 처음 열 때만 해당 기사 데이터를 요청한다.
type Format = 'letter' | 'webtoon' | 'podcast' | 'video';
const FORMATS: { id: Format; word: string; label: string; icon: ReactNode }[] = [
  { id: 'letter', word: '레터', label: '레터', icon: <path d="M4 5h16v14H4zM4 7l8 6 8-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /> },
  { id: 'webtoon', word: '웹툰', label: '웹툰', icon: <path d="M3 4h8v8H3zM13 4h8v5h-8zM13 11h8v9h-8zM3 14h8v6H3z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /> },
  { id: 'podcast', word: '소리', label: '팟캐스트', icon: <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /> },
  { id: 'video', word: '영상', label: '영상', icon: <><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M10 9.5v5l4.5-2.5z" fill="currentColor" /></> },
];
type Open = { kind: 'format'; id: Format } | null;

const detailCache = new Map<string, Promise<CmsLens | null>>();
function loadDetail(slug: string): Promise<CmsLens | null> {
  let hit = detailCache.get(slug);
  if (!hit) {
    hit = fetch(`${CMS_API_URL}/api/v2/posts/${encodeURIComponent(slug)}?channel=lens`)
      .then((r) => (r.ok ? (r.json() as Promise<{ post?: CmsLens }>) : null))
      .then((d) => d?.post ?? null)
      .catch(() => null);
    detailCache.set(slug, hit);
    void hit.then((v) => { if (!v) detailCache.delete(slug); });
  }
  return hit;
}
const itemOf = (post: CmsLens | null, id: Format): CmsLensItem | undefined =>
  post?.lenses?.find((f) => f.format === id || f.label === FORMATS.find((x) => x.id === id)?.label);

const swallow = (e: { preventDefault: () => void; stopPropagation: () => void }) => { e.preventDefault(); e.stopPropagation(); };
const onEnter = (fn: () => void) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { swallow(e); fn(); } };

function Cuts({ item }: { item: CmsLensItem }) {
  const cuts = item.images ?? [];
  if (cuts.length === 0) return <span className="lv-msg">웹툰 컷을 찾지 못했어요.</span>;
  // 웹툰은 세로로 이어 붙여 스크롤로 본다. 컷이 화면에 세로로 읽는다.
  return (
    <span className="lv-scroll">
      {cuts.map((cut, i) => (
        <span key={cut.url} className="lv-cut">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cut.url} alt={cut.caption || `컷 ${i + 1}`} loading={i < 2 ? 'eager' : 'lazy'} draggable={false} />
          {cut.text_caption && <span className="lv-cap">{cut.caption}</span>}
        </span>
      ))}
      <span className="lv-end">끝</span>
    </span>
  );
}

// 가운데 모달 — 사진 위 작은 판은 보기 어려워 형식(레터·웹툰·소리·영상)은 화면 가운데에서 크게 연다.
// 포털로 body에 그리지만 React 이벤트는 부모(<a>)로 올라가므로 바깥 .lv의 swallow가 기사 이동을 막는다.
function FormatModal({ id, tabs, headline, body, onSelect, onClose }: { id: Format; tabs: { id: Format; word: string }[]; headline: string; body: ReactNode; onSelect: (id: Format) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [prog, setProg] = useState(0);
  useEffect(() => {
    const el = dialog.current!;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    el.showModal();
    return () => { el.close(); document.body.style.overflow = prev; };
  }, []);
  const measure = () => {
    const el = bodyRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    setProg(max > 0 ? el.scrollTop / max : 0);
  };
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
    const raf = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(raf);
  }, [id]);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <dialog ref={dialog} className={`lvm-back reader-${id}`} aria-label={headline}
      onCancel={onClose} onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }}>
      <div className={`lvm lvm-${id}`}>
        <div className="lvm-head">
          <span className="lvm-brand">LENS</span>
          <div className="lvm-tabs" role="group" aria-label="기사 형식">
            {tabs.map(t => (
              <button type="button" key={t.id} aria-pressed={t.id === id} className="lvm-tab"
                onClick={() => onSelect(t.id)}>{t.word}</button>
            ))}
          </div>
          <button type="button" className="lvm-x" aria-label="닫기" onClick={onClose}><X size={21} /></button>
          <div className="lvm-prog" aria-hidden><i style={{ transform: `scaleX(${prog})` }} /></div>
        </div>
        <div ref={bodyRef} className="lvm-body" onScroll={measure} tabIndex={0}>
          {id !== 'podcast' && <h2 className="lvm-title">{displayHeadline(headline)}</h2>}
          {body}
        </div>
      </div>
    </dialog>,
    document.body,
  );
}

type Shortcut = { format: number; photo: string | null; href: string; onOpen: () => void };

export function FrontStory({ post, format, href, onOpen }: { post: CmsLens; format: number; href: string; onOpen: () => void }) {
  const letter = itemOf(post, 'letter');
  return <ArticleLenses inline slug={post.id} headline={displayHeadline(post.headline)}
    sentences={letter?.bullets ?? []} formats={(post.lenses ?? []).map(item => item.label)}
    shortcut={{ format, photo: pickLensPhoto(post), href, onOpen }} />;
}

export function ArticleLenses({ shortcut, slug, headline, sentences, formats, quiet = false, inline = false }: { shortcut?: Shortcut; slug: string; headline: string; sentences: string[]; formats: string[]; quiet?: boolean; inline?: boolean }) {
  const have = FORMATS.filter((f) => formats.includes(f.label));
  const [open, setOpen] = useState<Open>(null);
  const [post, setPost] = useState<CmsLens | null | undefined>(undefined);


  const openFormat = (id: Format) => {
    setOpen({ kind: 'format', id });
    if (id !== 'letter' && !post) {
      setPost(undefined);
      void loadDetail(slug).then(setPost);
    }
  };
  const fmt = open?.kind === 'format' ? open.id : null;
  const item = fmt && fmt !== 'letter' ? itemOf(post ?? null, fmt) : undefined;
  const letterLines = sentences.filter(Boolean);
  const preferred = shortcut && FORMATS[shortcut.format];
  if (shortcut && (!preferred || !have.includes(preferred))) {
    return <Link className={styles.story} href={shortcut.href} onClick={shortcut.onOpen}>오늘 1면 · {headline} →</Link>;
  }
  if (!have.length) return null;
  const modal = fmt && <FormatModal
        id={fmt} tabs={have.map((f) => ({ id: f.id, word: f.label }))} headline={headline} onSelect={openFormat} onClose={() => setOpen(null)}
        body={<>
          {fmt === 'letter' && <span className="lv-letter">{letterLines.length ? letterLines.map((l, i) => <span key={i}>{l}</span>) : <span>핵심 문장을 준비 중이에요.</span>}</span>}
          {fmt !== 'letter' && post === undefined && <span className="lv-msg">불러오는 중…</span>}
          {fmt !== 'letter' && post === null && <span className="lv-msg">불러오지 못했어요. 기사에서 확인해 주세요.</span>}
          {fmt === 'webtoon' && post && (item ? <Cuts item={item} /> : <span className="lv-msg">웹툰이 아직 없어요.</span>)}
          {fmt === 'podcast' && post && (item ? <ArticleRadio item={item} editorId={post.editor_id} headline={displayHeadline(headline)} /> : <span className="lv-msg">팟캐스트가 아직 없어요.</span>)}
          {fmt === 'video' && post && (item?.video_url
            ? <video autoPlay className="lv-video" src={item.video_url} poster={item.thumbnail_url ?? undefined} controls playsInline preload="metadata" />
            : <span className="lv-msg">영상이 아직 없어요.</span>)}
        </>} />;

  if (shortcut && preferred) {
    const action = { letter: '레터 읽기', webtoon: '웹툰 펼치기', podcast: '팟캐스트 듣기', video: '영상 재생' }[preferred.id];
    return <>
      <button type="button" className={styles.story} aria-haspopup="dialog" data-format={preferred.id}
        onClick={() => { shortcut.onOpen(); openFormat(preferred.id); }}>
        {shortcut.photo && <Image src={shortcut.photo} alt="" fill sizes="350px" />}
        <span className={styles.issue}><svg viewBox="0 0 24 24" aria-hidden>{preferred.icon}</svg>오늘의 1면</span>
        <strong>{headline}</strong>
        <span className={styles.start}>{action} <span aria-hidden>{preferred.id === 'podcast' || preferred.id === 'video' ? '▶' : '→'}</span></span>
      </button>
      {modal}
    </>;
  }
  if (inline) {
    return (
      <>
        <div className={styles.formats} role="group" aria-label="기사 미리보기">
          <span aria-hidden>기사 미리보기</span>
          {have.map(f => (
            <button key={f.id} type="button" aria-haspopup="dialog" aria-expanded={fmt === f.id}
              onClick={() => openFormat(f.id)}>
              <svg viewBox="0 0 24 24" aria-hidden>{f.icon}</svg>
              {f.label}
            </button>
          ))}
        </div>
        {modal}
      </>
    );
  }
  return (
    <span className="lv" data-quiet={quiet || undefined} data-open={open !== null || undefined} onClick={swallow}>
      {modal}
      <span className="lv-slip">
        <span className="lv-words">
          {have.map((f) => (
            <span key={f.id} role="button" tabIndex={0} aria-expanded={fmt === f.id} data-on={fmt === f.id || undefined}
              onClick={(e) => { swallow(e); if (fmt === f.id) setOpen(null); else openFormat(f.id); }} onKeyDown={onEnter(() => openFormat(f.id))} aria-label={f.word} title={f.word}><svg viewBox="0 0 24 24" aria-hidden>{f.icon}</svg></span>
          ))}
        </span>
      </span>
    </span>
  );
}

export const ARTICLE_LENSES_CSS = `
.lv { position: absolute; inset: 0; z-index: 3; pointer-events: none; font-family: inherit; }
.lv > * { pointer-events: auto; }
/* 사진 모서리의 알약 — 어두운 반투명 바탕, 아바타 4명 + 형식 아이콘 */
.lv-slip { position: absolute; left: 10px; bottom: 10px; display: flex; align-items: center; gap: 12px; padding: 5px 12px 5px 5px; border-radius: 999px; background: rgba(20,16,12,.58); backdrop-filter: blur(8px); color: #fff; }
.lv-avs { display: flex; padding-right: 10px; }
.lv-av { position: relative; z-index: var(--z); width: 34px; height: 34px; margin-right: -10px; border-radius: 50%; cursor: pointer; box-shadow: 0 3px 8px -2px rgba(0,0,0,.55); transition: transform .3s cubic-bezier(.22,1,.36,1); }
.lv-av:focus-visible, .lv-words > span:focus-visible, .lv-next:focus-visible, .lv-x:focus-visible, .lv-play:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.sp-ht .lv-av img { display: block; width: 100%; height: 100%; border-radius: 50%; object-fit: cover; filter: none !important; transform: none !important; }
.lv-av[data-on] { z-index: 9; transform: translateY(-4px) scale(1.14); }
.lv-words { display: flex; gap: 2px; padding-left: 12px; border-left: 1px solid rgba(255,255,255,.22); }
.lv-words > span { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; cursor: pointer; color: rgba(255,255,255,.82); transition: background .2s, color .2s; }
.lv-words > span svg { width: 17px; height: 17px; }
.lv-words > span:hover { background: rgba(255,255,255,.16); }
.lv-words > span[data-on] { background: #fff; color: #1c1a17; }
/* 조용한 모드 — 대표 사진이 아닌 곳은 평소엔 숨어 있다가 사진에 올리거나(PC) 포커스할 때만 나타난다. 터치 기기는 올릴 수 없어 항상 보인다. */
.lv[data-quiet] .lv-slip { opacity: 0; transform: translateY(6px); pointer-events: none; transition: opacity .25s ease, transform .3s cubic-bezier(.22,1,.36,1); }
.sp-ht:hover .lv[data-quiet] .lv-slip, .lv[data-quiet]:focus-within .lv-slip, .lv[data-quiet][data-open] .lv-slip { opacity: 1; transform: none; pointer-events: auto; }
@media (hover: none) { .lv[data-quiet] .lv-slip { opacity: 1; transform: none; pointer-events: auto; } }
/* 열린 판 — 시선은 에디터 색 말풍선, 형식은 따뜻한 종이색 */
.lv-sheet { position: absolute; background: #fffdf8; color: #1c1a17; border-radius: 14px; box-shadow: 0 14px 28px -10px rgba(0,0,0,.55), 0 0 0 1px rgba(28,26,23,.1); animation: lv-pop .26s cubic-bezier(.22,1,.36,1); }
.lv-bub { left: 8px; bottom: 62px; display: flex; flex-direction: column; gap: 4px; width: min(400px, calc(100% - 16px)); padding: 9px 14px 8px; background: var(--bg); box-shadow: 0 14px 28px -10px rgba(0,0,0,.55), 0 0 0 1px color-mix(in srgb, var(--fg) 22%, transparent); }
.lv-bub::after { content: ''; position: absolute; left: var(--ax); bottom: -6px; width: 12px; height: 12px; background: var(--bg); transform: rotate(45deg); box-shadow: 2px 2px 0 0 color-mix(in srgb, var(--fg) 16%, transparent); }
.lv-bub b { display: flex; align-items: baseline; gap: 7px; font-size: 12.5px; color: var(--fg); }
.lv-bub b small { font-size: 11px; font-weight: 500; color: #7a7266; }
.lv-text { font-size: 13.5px; font-weight: 600; line-height: 1.65; letter-spacing: -.02em; word-break: keep-all; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.lv-text mark { background: linear-gradient(transparent 58%, rgba(246,215,122,.6) 58%); color: inherit; }
.lv-foot { display: flex; align-items: center; gap: 9px; font-size: 11px; color: #7a7266; }
.lv-foot i { flex: 1; height: 2px; border-radius: 2px; background: linear-gradient(90deg, var(--fg) var(--p), color-mix(in srgb, var(--fg) 18%, transparent) var(--p)); }
.lv-next { cursor: pointer; font-size: 11.5px; font-weight: 700; color: var(--fg); white-space: nowrap; }
@keyframes lv-pop { from { opacity: 0; transform: translateY(8px) scale(.98); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .lv-sheet { animation: none; } .lv-av { transition: none; } }
@media (max-width: 600px) { .lv-text { -webkit-line-clamp: 3; font-size: 13px; line-height: 1.55; } .lv-words > span { width: 34px; height: 34px; } }

/* 형식 전환과 닫기는 콘텐츠와 분리해 화면 위에 유지한다. */
.lvm-back {
  position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none;
  border: 0; padding: 0; margin: 0; color: #f5f3ee; background: #101523;
}
.lvm-back::backdrop { background: #0c101b; }
.reader-podcast { background: radial-gradient(ellipse at 50% 25%, #243451, #0b101d 72%); }
.reader-letter { background: #f8f4ec; color: #172334; }
.reader-video { background: #06080d; }
.lvm { width: min(100%, 1000px); margin: auto; height: 100%; display: flex; flex-direction: column; }
.lvm-head {
  position: relative; padding: calc(12px + env(safe-area-inset-top)) 20px 12px;
  display: grid; grid-template-columns: 1fr auto 1fr; align-items: center;
  border-bottom: 1px solid #8992a344;
}
.lvm-brand { font: 800 21px Georgia,serif; letter-spacing: -.04em; }
.lvm-tabs { display: flex; gap: 3px; }
.lvm-tab, .lvm-x { color: inherit; cursor: pointer; min-height: 42px; border-radius: 24px; font: 650 14px/1.2 sans-serif; }
.lvm-tab { padding: 0 17px; opacity: .75; }
.lvm-tab:hover, .lvm-x:hover { background: #8291ab26; opacity: 1; }
.lvm-tab[aria-pressed=true] { color: #10182c; background: #fff8eb; opacity: 1; }
.reader-letter .lvm-tab[aria-pressed=true] { background: #132642; color: white; }
.lvm-x { justify-self: end; display: grid; place-items: center; width: 42px; }
.lvm-prog { position: absolute; inset: auto 0 -1px; height: 2px; }
.lvm-prog i { display: block; height: 100%; background: #ecc684; transform-origin: left; }
.reader-letter .lvm-prog i { background: #30578c; }
.lvm-body {
  flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: auto; overscroll-behavior: contain;
  padding: clamp(20px,4vh,48px) 20px calc(28px + env(safe-area-inset-bottom)); scrollbar-width: thin;
}
.lvm-body > * { flex: none; }
.lvm-title { width: min(100%,640px); margin: 0 auto 24px; font: 800 clamp(21px,3vw,32px)/1.45 'Noto Serif KR',serif; word-break: keep-all; text-wrap: balance; letter-spacing: -.035em; }
.lv-msg { margin: auto; font-size: 15px; }
.lv-letter { display: grid; gap: 1.3em; width: min(100%,640px); margin: 0 auto auto; padding: 28px 0; border-top: 3px double; font: 500 clamp(18px,2vw,21px)/1.95 'Noto Serif KR',serif; letter-spacing: -.02em; overflow-wrap: anywhere; }
.lvm-letter .lvm-title { margin-top: auto; }
.lv-scroll { display: flex; flex-direction: column; max-width: 560px; margin: 0 auto; width: 100%; }
.lvm-webtoon .lvm-title { max-width: 560px; }
.lv-cut img { display: block; width: 100%; height: auto; }
.lv-cap { display: block; padding: 14px 6px 24px; font-size: 16px; line-height: 1.65; word-break: keep-all; }
.lv-end { margin: 28px auto; font-size: 13px; }
.lvm-video .lvm-title { margin-top: auto; font-size: clamp(17px,2vw,22px); text-align: center; }
.lv-video { margin: 0 auto auto; width: 100%; max-height: 72dvh; background: black; }
@media (max-width:600px) {
  .lvm-brand { display: none; }
  .lvm-head { grid-template-columns: auto 1fr; padding: calc(7px + env(safe-area-inset-top)) 9px 7px; }
  .lvm-tab { padding: 0 clamp(7px,2.5vw,14px); font-size: 13px; }
  .lvm-body { padding-inline: 16px; }
}
@media (prefers-reduced-motion:no-preference) {
  .lvm-back[open] .lvm-body { animation: lvm-rise .32s ease-out; }
  @keyframes lvm-rise { from { opacity: 0; transform: translateY(10px); } }
}
`;

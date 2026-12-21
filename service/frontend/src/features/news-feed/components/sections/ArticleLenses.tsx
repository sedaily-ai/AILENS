'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { EDITORS } from '@ailens/domain';
import { CMS_API_URL } from '@/shared/config/apiClient';
import type { CmsLens, CmsLensItem } from '@/shared/lib/api/cmsPostTypes';
import { takesOf } from '../../lib/paperLenses';

// 지면 사진 모서리의 '시선·형식' 띠 — 사진 위 한 줄 캡션처럼 얹혀 자리를 차지하지 않는다.
//  · 아바타를 누르면(PC는 올리면) 그 에디터의 시선 한 문장, 글자를 누르면 그 형식(레터·웹툰·소리·영상)이 사진 자리에서 열린다.
//  · 웹툰·소리·영상은 처음 열 때만 그 기사 하나를 가져온다(홈 목록은 용량 때문에 이 데이터를 싣지 않는다). 자동 재생은 하지 않는다.
//  · 사진은 <a> 안에 있어 클릭이 기사 이동으로 번지지 않게 막는다(role=button 요소).
type Format = 'letter' | 'webtoon' | 'podcast' | 'video';
const FORMATS: { id: Format; word: string; label: string }[] = [
  { id: 'letter', word: '레터', label: '레터' },
  { id: 'webtoon', word: '웹툰', label: '웹툰' },
  { id: 'podcast', word: '소리', label: '팟캐스트' },
  { id: 'video', word: '영상', label: '영상' },
];
type Open = { kind: 'editor'; i: number; pinned: boolean } | { kind: 'format'; id: Format } | null;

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

function withMarks(text: string, marks: string[]): ReactNode {
  if (marks.length === 0) return text;
  const re = new RegExp(`(${marks.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').split('').join('\\s?')).join('|')})`, 'g');
  return text.split(re).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));
}
const mmss = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');
const swallow = (e: { preventDefault: () => void; stopPropagation: () => void }) => { e.preventDefault(); e.stopPropagation(); };
const onEnter = (fn: () => void) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { swallow(e); fn(); } };

function Cuts({ item }: { item: CmsLensItem }) {
  const cuts = item.images ?? [];
  const [n, setN] = useState(0);
  if (cuts.length === 0) return <span className="lv-msg">웹툰 컷을 찾지 못했어요.</span>;
  const cut = cuts[Math.min(n, cuts.length - 1)];
  const go = (d: number) => setN((v) => (v + d + cuts.length) % cuts.length);
  return (
    <span className="lv-toon">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={cut.url} alt={cut.caption} draggable={false} />
      {cut.text_caption && <span className="lv-cap">{cut.caption}</span>}
      <span className="lv-pager">
        <span role="button" tabIndex={0} aria-label="이전 컷" onClick={(e) => { swallow(e); go(-1); }} onKeyDown={onEnter(() => go(-1))}>‹</span>
        <i>{n + 1} / {cuts.length}</i>
        <span role="button" tabIndex={0} aria-label="다음 컷" onClick={(e) => { swallow(e); go(1); }} onKeyDown={onEnter(() => go(1))}>›</span>
      </span>
    </span>
  );
}

function Sound({ item, title }: { item: CmsLensItem; title: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [d, setD] = useState(0);
  if (!item.media_url) return <span className="lv-msg">오디오를 찾지 못했어요.</span>;
  const toggle = () => { const a = ref.current; if (!a) return; if (a.paused) void a.play(); else a.pause(); };
  return (
    <span className="lv-sound">
      <audio ref={ref} src={item.media_url} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} onLoadedMetadata={(e) => setD(e.currentTarget.duration)} />
      <span role="button" tabIndex={0} className="lv-play" aria-label={playing ? '일시정지' : '재생'} onClick={(e) => { swallow(e); toggle(); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { swallow(e); toggle(); } }}>
        {playing ? '❚❚' : '▶'}
      </span>
      <span className="lv-st"><b>{title}</b><small>{mmss(t)}{d ? ` / ${mmss(d)}` : ''}</small></span>
      <i className="lv-bar"><u style={{ width: d ? `${(t / d) * 100}%` : '0%' }} /></i>
    </span>
  );
}

export function ArticleLenses({ slug, headline, sentences, shown, formats }: { slug: string; headline: string; sentences: string[]; shown: string[]; formats: string[] }) {
  const takes = useMemo(() => takesOf(headline, sentences, shown), [headline, sentences, shown]);
  const have = FORMATS.filter((f) => formats.includes(f.label));
  const [open, setOpen] = useState<Open>(null);
  const [post, setPost] = useState<CmsLens | null | undefined>(undefined);
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(null); };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  const openFormat = (id: Format) => {
    setOpen({ kind: 'format', id });
    if (id !== 'letter' && post === undefined) void loadDetail(slug).then(setPost);
  };
  const canHover = () => typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches;
  const edit = open?.kind === 'editor' ? takes[open.i] : null;
  const ed = edit ? EDITORS.find((e) => e.id === edit.id) : undefined;
  const fmt = open?.kind === 'format' ? open.id : null;
  const item = fmt && fmt !== 'letter' ? itemOf(post ?? null, fmt) : undefined;
  const letterLines = sentences.slice(0, 3);

  return (
    <span ref={root} className="lv" onClick={swallow} onMouseLeave={() => { if (open?.kind === 'editor' && !open.pinned) setOpen(null); }}>
      {edit && ed && open?.kind === 'editor' && (
        <span className="lv-sheet lv-bub" role="note" aria-live="polite" style={{ ['--ax' as string]: `${22 + open.i * 26}px` }}>
          <b>{ed.nickname}<small>{edit.label}</small></b>
          <span className="lv-text">{withMarks(edit.text, edit.marks)}</span>
          <span className="lv-foot">
            <span>{open.i + 1} / {takes.length}</span>
            <i style={{ ['--p' as string]: `${((open.i + 1) / takes.length) * 100}%` }} />
            <span role="button" tabIndex={0} className="lv-next" onClick={(e) => { swallow(e); setOpen({ kind: 'editor', i: (open.i + 1) % takes.length, pinned: true }); }}
              onKeyDown={onEnter(() => setOpen({ kind: 'editor', i: (open.i + 1) % takes.length, pinned: true }))}>다음 시선 ▶</span>
          </span>
        </span>
      )}
      {fmt && (
        <span className={`lv-sheet lv-fmt lv-${fmt}`} role="region" aria-label={`${FORMATS.find((f) => f.id === fmt)?.word} 미리 보기`}>
          <span role="button" tabIndex={0} className="lv-x" aria-label="닫기" onClick={(e) => { swallow(e); setOpen(null); }} onKeyDown={onEnter(() => setOpen(null))}>닫기 ×</span>
          {fmt === 'letter' && (
            <span className="lv-letter">{letterLines.length ? letterLines.map((l, i) => <span key={i}>{l}</span>) : <span>핵심 문장을 준비 중이에요.</span>}</span>
          )}
          {fmt !== 'letter' && post === undefined && <span className="lv-msg">불러오는 중…</span>}
          {fmt !== 'letter' && post === null && <span className="lv-msg">불러오지 못했어요. 기사에서 확인해 주세요.</span>}
          {fmt === 'webtoon' && post && (item ? <Cuts item={item} /> : <span className="lv-msg">웹툰이 아직 없어요.</span>)}
          {fmt === 'podcast' && post && (item ? <Sound item={item} title={headline} /> : <span className="lv-msg">팟캐스트가 아직 없어요.</span>)}
          {fmt === 'video' && post && (item?.video_url
            ? <video className="lv-video" src={item.video_url} poster={item.thumbnail_url ?? undefined} controls playsInline preload="metadata" onClick={(e) => e.stopPropagation()} />
            : <span className="lv-msg">영상이 아직 없어요.</span>)}
        </span>
      )}
      <span className="lv-slip">
        <span className="lv-avs">
          {takes.map((t, i) => {
            const e = EDITORS.find((x) => x.id === t.id);
            if (!e) return null;
            const on = open?.kind === 'editor' && open.i === i;
            return (
              <span key={t.id} role="button" tabIndex={0} aria-expanded={on} aria-label={`${e.nickname}의 시선`} data-on={on || undefined}
                className="lv-av" style={{ ['--z' as string]: 4 - i }}
                onClick={(ev) => { swallow(ev); setOpen(on && open?.kind === 'editor' && open.pinned ? null : { kind: 'editor', i, pinned: true }); }}
                onKeyDown={onEnter(() => setOpen({ kind: 'editor', i, pinned: true }))}
                onMouseEnter={() => { if (canHover() && !(open?.kind === 'editor' && open.pinned)) setOpen({ kind: 'editor', i, pinned: false }); }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={e.image} alt="" width={28} height={28} draggable={false} />
              </span>
            );
          })}
        </span>
        <span className="lv-words">
          {have.map((f) => (
            <span key={f.id} role="button" tabIndex={0} aria-expanded={fmt === f.id} data-on={fmt === f.id || undefined}
              onClick={(e) => { swallow(e); if (fmt === f.id) setOpen(null); else openFormat(f.id); }} onKeyDown={onEnter(() => openFormat(f.id))}>{f.word}</span>
          ))}
        </span>
      </span>
    </span>
  );
}

export const ARTICLE_LENSES_CSS = `
.lv { position: absolute; inset: 0; z-index: 3; pointer-events: none; font-family: inherit; }
.lv > * { pointer-events: auto; }
/* 사진 모서리 캡션 띠 — 사진 크레딧 띠처럼 종이색 바탕에 잉크색 글자 */
.lv-slip { position: absolute; left: 0; bottom: 0; display: flex; align-items: center; gap: 10px; padding: 5px 12px 5px 6px; background: #f6f1e5; color: #1c1a17; box-shadow: 0 -1px 0 rgba(28,26,23,.12); }
.lv-avs { display: flex; }
.lv-av { position: relative; z-index: var(--z); width: 26px; height: 26px; margin-right: -7px; border-radius: 50%; cursor: pointer; box-shadow: 0 0 0 1.5px #f6f1e5; transition: transform .25s cubic-bezier(.22,1,.36,1); }
.lv-av:focus-visible, .lv-words > span:focus-visible, .lv-next:focus-visible, .lv-x:focus-visible, .lv-pager > span:focus-visible, .lv-play:focus-visible { outline: 2px solid #1c1a17; outline-offset: 2px; }
.sp-ht .lv-av img { display: block; width: 100%; height: 100%; border-radius: 50%; object-fit: cover; filter: none !important; transform: none !important; }
.lv-av[data-on] { z-index: 9; transform: translateY(-3px) scale(1.12); }
.lv-words { display: flex; gap: 0; margin-left: 8px; font-size: 12px; font-weight: 600; letter-spacing: -.01em; }
.lv-words > span { cursor: pointer; padding: 2px 0; color: #1c1a17; }
.lv-words > span + span::before { content: '·'; display: inline-block; text-decoration: none; margin: 0 7px; color: rgba(28,26,23,.4); font-weight: 400; }
.lv-words > span:hover, .lv-words > span[data-on] { text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 1px; }
/* 열린 판 — 같은 종이색, 잉크 글자. 유리·블러 없음 */
.lv-sheet { position: absolute; background: #f6f1e5; color: #1c1a17; box-shadow: 0 0 0 1px rgba(28,26,23,.14), 0 10px 22px -12px rgba(0,0,0,.5); animation: lv-pop .22s ease-out; }
.lv-bub { left: 8px; bottom: 44px; display: flex; flex-direction: column; gap: 4px; width: min(380px, calc(100% - 16px)); padding: 9px 14px 8px; }
.lv-bub::after { content: ''; position: absolute; left: var(--ax); bottom: -5px; width: 10px; height: 10px; background: #f6f1e5; transform: rotate(45deg); box-shadow: 1px 1px 0 0 rgba(28,26,23,.14); }
.lv-bub b { display: flex; align-items: baseline; gap: 7px; font-size: 12.5px; }
.lv-bub b small { font-size: 11px; font-weight: 500; color: #7a7266; }
.lv-text { font-size: 13.5px; font-weight: 600; line-height: 1.65; letter-spacing: -.02em; word-break: keep-all; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.lv-text mark { background: linear-gradient(transparent 58%, rgba(236,196,92,.55) 58%); color: inherit; }
.lv-foot { display: flex; align-items: center; gap: 9px; font-size: 11px; color: #7a7266; }
.lv-foot i { flex: 1; height: 1px; background: linear-gradient(90deg, #1c1a17 var(--p), rgba(28,26,23,.2) var(--p)); }
.lv-next { cursor: pointer; font-size: 11.5px; font-weight: 700; color: #1c1a17; white-space: nowrap; }
.lv-fmt { left: 8px; right: 8px; bottom: 44px; display: flex; flex-direction: column; padding: 10px 14px 12px; max-height: calc(100% - 52px); }
.lv-x { align-self: flex-end; cursor: pointer; font-size: 11px; color: #7a7266; margin-bottom: 4px; }
.lv-msg { font-size: 12.5px; color: #7a7266; padding: 6px 0; }
.lv-letter { display: flex; flex-direction: column; gap: 6px; font: 600 14px/1.65 var(--font-serif, 'Noto Serif KR', serif); letter-spacing: -.02em; word-break: keep-all; }
.lv-letter > span { padding-left: 10px; border-left: 2px solid rgba(28,26,23,.5); }
.lv-webtoon { top: 8px; max-height: none; }
.lv-toon { position: relative; display: flex; flex-direction: column; gap: 6px; min-height: 0; flex: 1; }
.lv-toon img { width: 100%; flex: 1; min-height: 0; object-fit: contain; background: #f6f1e5; display: block; }
.lv-cap { font-size: 12.5px; line-height: 1.55; font-weight: 500; letter-spacing: -.01em; word-break: keep-all; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.lv-pager { display: flex; align-items: center; justify-content: space-between; font-size: 11.5px; color: #7a7266; }
.lv-pager > span { cursor: pointer; font-size: 20px; line-height: 1; padding: 0 8px; color: #1c1a17; }
.lv-pager i { font-style: normal; }
.lv-sound { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.lv-play { width: 34px; height: 34px; border-radius: 50%; background: #1c1a17; color: #f6f1e5; display: grid; place-items: center; font-size: 11px; cursor: pointer; padding-left: 2px; }
.lv-st { display: flex; flex-direction: column; min-width: 0; flex: 1; line-height: 1.4; }
.lv-st b { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lv-st small { font-size: 11.5px; color: #7a7266; }
.lv-bar { flex-basis: 100%; height: 2px; background: rgba(28,26,23,.18); }
.lv-bar u { display: block; height: 100%; background: #1c1a17; }
.lv-video { width: 100%; max-height: 100%; background: #000; display: block; }
.lv-video ~ *, .lv-fmt.lv-video { padding: 0; }
.lv-fmt.lv-video { top: 8px; max-height: none; background: #000; }
.lv-fmt.lv-video .lv-x { color: #fff; padding: 6px 10px 0; }
@keyframes lv-pop { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .lv-sheet { animation: none; } .lv-av { transition: none; } }
@media (max-width: 600px) { .lv-text { -webkit-line-clamp: 3; font-size: 13px; line-height: 1.55; } .lv-words { font-size: 12.5px; } .lv-words > span { padding: 8px 0; } .lv-av { width: 30px; height: 30px; } }
`;

'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { EDITORS } from '@ailens/domain';
import { CMS_API_URL } from '@/shared/config/apiClient';
import type { CmsLens, CmsLensItem } from '@/shared/lib/api/cmsPostTypes';
import { takesOf } from '../../lib/paperLenses';

// 지면 사진 모서리의 '시선·형식' 띠 — 사진 위 한 줄 캡션처럼 얹혀 자리를 차지하지 않는다.
//  · 아바타를 누르면(PC는 올리면) 그 에디터의 시선 한 문장, 글자를 누르면 그 형식(레터·웹툰·소리·영상)이 사진 자리에서 열린다.
//  · 웹툰·소리·영상은 처음 열 때만 그 기사 하나를 가져온다(홈 목록은 용량 때문에 이 데이터를 싣지 않는다). 자동 재생은 하지 않는다.
//  · 사진은 <a> 안에 있어 클릭이 기사 이동으로 번지지 않게 막는다(role=button 요소).
type Format = 'letter' | 'webtoon' | 'podcast' | 'video';
const FORMATS: { id: Format; word: string; label: string; icon: ReactNode }[] = [
  { id: 'letter', word: '레터', label: '레터', icon: <path d="M4 5h16v14H4zM4 7l8 6 8-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /> },
  { id: 'webtoon', word: '웹툰', label: '웹툰', icon: <path d="M3 4h8v8H3zM13 4h8v5h-8zM13 11h8v9h-8zM3 14h8v6H3z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /> },
  { id: 'podcast', word: '소리', label: '팟캐스트', icon: <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /> },
  { id: 'video', word: '영상', label: '영상', icon: <><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M10 9.5v5l4.5-2.5z" fill="currentColor" /></> },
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
  if (cuts.length === 0) return <span className="lv-msg">웹툰 컷을 찾지 못했어요.</span>;
  // 웹툰은 세로로 이어 붙여 스크롤로 본다(컷 사이 간격 없이 한 장처럼).
  return (
    <span className="lv-scroll">
      {cuts.map((cut, i) => (
        <span key={cut.url} className="lv-cut">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cut.url} alt={cut.caption || `컷 ${i + 1}`} loading={i < 2 ? 'eager' : 'lazy'} draggable={false} />
          {cut.text_caption && <span className="lv-cap">{cut.caption}</span>}
        </span>
      ))}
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

// 가운데 모달 — 사진 위 작은 판은 보기 어려워 형식(레터·웹툰·소리·영상)은 화면 가운데에서 크게 연다.
// 포털로 body에 그리지만 React 이벤트는 부모(<a>)로 올라가므로 바깥 .lv의 swallow가 기사 이동을 막는다.
function FormatModal({ id, tabs, headline, body, onSelect, onClose }: { id: Format; tabs: { id: Format; word: string }[]; headline: string; body: ReactNode; onSelect: (id: Format) => void; onClose: () => void }) {
  const closeRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => { document.body.style.overflow = prev; back?.focus?.(); };
  }, []);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="lvm-back" onClick={(e) => { swallow(e); onClose(); }}>
      <div className={`lvm lvm-${id}`} role="dialog" aria-modal="true" aria-label={`${tabs.find((t) => t.id === id)?.word ?? ''} 보기`} onClick={(e) => e.stopPropagation()}>
        <div className="lvm-head">
          <span className="lvm-tabs" role="tablist">
            {tabs.map((t) => (
              <span key={t.id} role="tab" tabIndex={0} aria-selected={t.id === id} className="lvm-tab" data-on={t.id === id || undefined}
                onClick={(e) => { swallow(e); onSelect(t.id); }} onKeyDown={onEnter(() => onSelect(t.id))}>{t.word}</span>
            ))}
          </span>
          <span ref={closeRef} role="button" tabIndex={0} className="lvm-x" aria-label="닫기" onClick={(e) => { swallow(e); onClose(); }} onKeyDown={onEnter(onClose)}>닫기 ×</span>
        </div>
        <div className="lvm-title">{headline}</div>
        <div className="lvm-body">{body}</div>
      </div>
    </div>,
    document.body,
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
    const modal = open.kind === 'format';
    const away = (e: PointerEvent) => { if (!modal && !root.current?.contains(e.target as Node)) setOpen(null); };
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
        <span className="lv-sheet lv-bub" role="note" aria-live="polite" style={{ ['--ax' as string]: `${24 + open.i * 28}px`, ['--bg' as string]: ed.tone.bg, ['--fg' as string]: ed.tone.fg }}>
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
      {fmt && <FormatModal
        id={fmt} tabs={have.map((f) => ({ id: f.id, word: f.word }))} headline={headline} onSelect={openFormat} onClose={() => setOpen(null)}
        body={<>
          {fmt === 'letter' && <span className="lv-letter">{letterLines.length ? letterLines.map((l, i) => <span key={i}>{l}</span>) : <span>핵심 문장을 준비 중이에요.</span>}</span>}
          {fmt !== 'letter' && post === undefined && <span className="lv-msg">불러오는 중…</span>}
          {fmt !== 'letter' && post === null && <span className="lv-msg">불러오지 못했어요. 기사에서 확인해 주세요.</span>}
          {fmt === 'webtoon' && post && (item ? <Cuts item={item} /> : <span className="lv-msg">웹툰이 아직 없어요.</span>)}
          {fmt === 'podcast' && post && (item ? <Sound item={item} title="오디오 브리핑" /> : <span className="lv-msg">팟캐스트가 아직 없어요.</span>)}
          {fmt === 'video' && post && (item?.video_url
            ? <video className="lv-video" src={item.video_url} poster={item.thumbnail_url ?? undefined} controls playsInline preload="metadata" />
            : <span className="lv-msg">영상이 아직 없어요.</span>)}
        </>} />}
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
                <img src={e.image} alt="" width={34} height={34} draggable={false} />
              </span>
            );
          })}
        </span>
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
.lv-msg { font-size: 12.5px; color: #7a7266; padding: 6px 0; }
.lv-letter { display: flex; flex-direction: column; gap: 6px; font: 600 14px/1.65 var(--font-serif, 'Noto Serif KR', serif); letter-spacing: -.02em; word-break: keep-all; }
.lv-letter > span { padding-left: 10px; border-left: 2px solid rgba(28,26,23,.5); }
.lv-cap { font-size: 12.5px; line-height: 1.55; font-weight: 500; letter-spacing: -.01em; word-break: keep-all; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.lv-sound { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.lv-play { width: 36px; height: 36px; border-radius: 50%; background: #1c1a17; color: #fff; display: grid; place-items: center; font-size: 11px; cursor: pointer; padding-left: 2px; }
.lv-st { display: flex; flex-direction: column; min-width: 0; flex: 1; line-height: 1.4; }
.lv-st b { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.lv-st small { font-size: 11.5px; color: #7a7266; }
.lv-bar { flex-basis: 100%; height: 2px; background: rgba(28,26,23,.16); border-radius: 2px; }
.lv-bar u { display: block; height: 100%; background: #1c1a17; border-radius: 2px; }
.lv-video { width: 100%; max-height: 68vh; background: #000; display: block; border-radius: 10px; }
.lvm-back { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 20px; background: rgba(20,16,12,.62); animation: lvm-fade .2s ease-out; }
.lvm { width: min(720px, 100%); max-height: min(86vh, 860px); display: flex; flex-direction: column; background: #fffdf8; color: #1c1a17; border-radius: 18px; box-shadow: 0 30px 70px -20px rgba(0,0,0,.7); overflow: hidden; animation: lvm-pop .28s cubic-bezier(.22,1,.36,1); }
.lvm-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 14px 0 14px; }
.lvm-tabs { display: flex; gap: 4px; }
.lvm-tab { cursor: pointer; font-size: 13px; font-weight: 700; padding: 6px 14px; border-radius: 999px; color: #7a7266; transition: background .2s, color .2s; }
.lvm-tab:hover { background: rgba(28,26,23,.06); }
.lvm-tab[data-on] { background: #1c1a17; color: #fff; }
.lvm-tab:focus-visible { outline: 2px solid #1c1a17; outline-offset: 2px; }
.lvm-title { padding: 12px 18px 0; font: 700 15px/1.4 var(--font-serif, 'Noto Serif KR', serif); letter-spacing: -.02em; }
.lvm-x { cursor: pointer; font-size: 12px; color: #7a7266; white-space: nowrap; padding: 4px 2px; }
.lvm-x:focus-visible { outline: 2px solid #1c1a17; outline-offset: 2px; }
.lv-scroll { display: flex; flex-direction: column; max-width: 560px; margin: 0 auto; width: 100%; }
.lv-cut { display: block; }
.lv-cut img { display: block; width: 100%; height: auto; background: #f1ece0; }
.lvm-body { padding: 12px 18px 20px; overflow: auto; display: flex; flex-direction: column; min-height: 0; }
.lvm-body .lv-cap { font-size: 14.5px; -webkit-line-clamp: unset; display: block; padding: 8px 4px 14px; }
.lvm-body .lv-letter { font-size: 18px; gap: 12px; }
.lvm-body .lv-play { width: 48px; height: 48px; font-size: 14px; }
.lvm-body .lv-st b { font-size: 16px; }
.lvm-body .lv-st small { font-size: 13px; }
@keyframes lvm-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes lvm-pop { from { opacity: 0; transform: translateY(14px) scale(.97); } to { opacity: 1; transform: none; } }
@keyframes lv-pop { from { opacity: 0; transform: translateY(8px) scale(.98); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .lv-sheet, .lvm, .lvm-back { animation: none; } .lv-av { transition: none; } }
@media (max-width: 600px) { .lv-text { -webkit-line-clamp: 3; font-size: 13px; line-height: 1.55; } .lv-words > span { width: 34px; height: 34px; } }
`;

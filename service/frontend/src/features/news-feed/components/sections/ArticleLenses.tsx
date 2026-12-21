'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { EDITORS } from '@ailens/domain';
import { useArticleBookmark } from '@/entities/user';
import { rememberReturnTo } from '@/shared/lib/auth/returnTo';
import { takesOf, type LensTake } from '../../lib/paperLenses';

// 지면 사진 모서리에 겹쳐 있는 '네 가지 시선' — 사진 위에 얹혀 있어 자리를 차지하지 않고, 누르거나 올리면 말풍선이 사진 위로 뜬다.
// 사진은 <a> 안에 있어 클릭이 기사 이동으로 번지지 않게 막는다(role=button 요소로 만들었다).
function withMarks(text: string, marks: string[]): ReactNode {
  if (marks.length === 0) return text;
  const re = new RegExp(`(${marks.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').split('').join('\\s?')).join('|')})`, 'g');
  return text.split(re).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part));
}

// 말풍선이 열려 있을 때만 붙는 저장 버튼 — 기사 상세의 저장과 같은 계정 북마크(useArticleBookmark)를 쓴다. 닫혀 있으면 상태 조회 요청이 가지 않는다.
function SaveTake({ slug }: { slug: string }) {
  const router = useRouter();
  const { saved, toggle, busy, authLoading } = useArticleBookmark(slug);
  const onSave = async (e: { preventDefault: () => void; stopPropagation: () => void }) => {
    e.preventDefault(); e.stopPropagation();
    const outcome = await toggle();
    if (outcome === 'login') { rememberReturnTo(window.location.pathname + window.location.search); router.push('/login'); }
  };
  return (
    <span role="button" tabIndex={0} className="lv-save" aria-pressed={saved} aria-disabled={busy || authLoading}
      onClick={(e) => { if (!(busy || authLoading)) void onSave(e); }}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !(busy || authLoading)) { void onSave(e); } }}>
      {saved ? '저장됨' : '기사 저장'}
    </span>
  );
}

export function ArticleLenses({ slug, headline, sentences, shown }: { slug: string; headline: string; sentences: string[]; shown: string[] }) {
  const takes = useMemo(() => takesOf(headline, sentences, shown), [headline, sentences, shown]);
  const [open, setOpen] = useState<number | null>(null);
  const [pinned, setPinned] = useState(false);
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (open === null) return;
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) { setOpen(null); setPinned(false); } };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { setOpen(null); setPinned(false); } };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  const stop = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); };
  const canHover = () => typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches;
  const press = (i: number) => { if (open === i && pinned) { setOpen(null); setPinned(false); } else { setOpen(i); setPinned(true); } };
  const key = (i: number) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); press(i); } };
  const cur = open === null ? null : takes[open];
  const editorOf = (t: LensTake) => EDITORS.find((e) => e.id === t.id);
  const ed = cur ? editorOf(cur) : undefined;

  return (
    <span ref={root} className="lv" onClick={stop} onMouseLeave={() => { if (!pinned) setOpen(null); }}>
      {cur && ed && open !== null && (
        <span className="lv-bub" role="note" aria-live="polite" style={{ ['--bg' as string]: ed.tone.bg, ['--fg' as string]: ed.tone.fg, ['--ax' as string]: `${24 + open * 30}px` }}>
          <b>{ed.nickname}<small>{cur.label}</small></b>
          <span className="lv-text">{withMarks(cur.text, cur.marks)}</span>
          <span className="lv-foot">
            <span>{open + 1} / {takes.length}</span>
            <SaveTake slug={slug} />
            <i style={{ ['--p' as string]: `${((open + 1) / takes.length) * 100}%` }} />
            <span role="button" tabIndex={0} className="lv-next" onClick={(e) => { stop(e); setOpen((open + 1) % takes.length); setPinned(true); }}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); setOpen((open + 1) % takes.length); setPinned(true); } }}>다음 시선 ▶</span>
          </span>
        </span>
      )}
      <span className="lv-stack">
        {takes.map((t, i) => {
          const e = editorOf(t);
          if (!e) return null;
          return (
            <span key={t.id} role="button" tabIndex={0} aria-expanded={open === i} aria-label={`${e.nickname}의 시선`} data-on={open === i || undefined}
              className="lv-av" style={{ ['--z' as string]: 4 - i }}
              onClick={(ev) => { stop(ev); press(i); }} onKeyDown={key(i)} onMouseEnter={() => { if (canHover() && !pinned) setOpen(i); }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={e.image} alt="" width={40} height={40} draggable={false} />
            </span>
          );
        })}
        <span className="lv-cnt" aria-hidden>{open === null ? '4가지 시선 보기' : ''}</span>
      </span>
    </span>
  );
}

export const ARTICLE_LENSES_CSS = `
.lv { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
.lv > * { pointer-events: auto; }
.lv-stack { position: absolute; left: 8px; bottom: 8px; display: flex; align-items: center; padding: 4px 12px 4px 5px; border-radius: 999px; background: rgba(20,16,12,.55); backdrop-filter: blur(6px); }
.lv-av { position: relative; z-index: var(--z); width: 38px; height: 38px; margin-right: -11px; border-radius: 50%; cursor: pointer; box-shadow: 0 4px 10px -2px rgba(0,0,0,.45); transition: transform .3s cubic-bezier(.22,1,.36,1); }
.lv-av:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.sp-ht .lv-av img { display: block; width: 100%; height: 100%; border-radius: 50%; object-fit: cover; filter: none !important; transform: none !important; }
.lv-av[data-on] { z-index: 9; transform: translateY(-6px) scale(1.14); }
.lv-cnt { margin-left: 19px; font-size: 11.5px; font-weight: 700; color: #fff; white-space: nowrap; }
.lv-cnt:empty { display: none; }
.lv-stack:has(.lv-cnt:empty) { padding-right: 16px; }
.lv-bub { position: absolute; left: 8px; bottom: 62px; display: flex; flex-direction: column; gap: 4px; width: min(400px, calc(100% - 16px)); padding: 9px 14px 8px; border-radius: 14px; background: var(--bg); color: #1c1a17; box-shadow: 0 14px 28px -10px rgba(0,0,0,.55), 0 0 0 1px color-mix(in srgb, var(--fg) 22%, transparent); animation: lv-pop .28s cubic-bezier(.22,1,.36,1); }
.lv-bub::after { content: ''; position: absolute; left: var(--ax); bottom: -6px; width: 12px; height: 12px; background: var(--bg); transform: rotate(45deg); box-shadow: 2px 2px 0 0 color-mix(in srgb, var(--fg) 16%, transparent); }
.lv-bub b { display: flex; align-items: baseline; gap: 7px; font-size: 12.5px; color: var(--fg); }
.lv-bub b small { font-size: 11px; font-weight: 500; color: #7a7266; }
.lv-text { font-size: 13.5px; font-weight: 600; line-height: 1.65; letter-spacing: -.02em; word-break: keep-all; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.lv-text mark { background: linear-gradient(transparent 58%, rgba(246,215,122,.6) 58%); color: inherit; }
.lv-foot { display: flex; align-items: center; gap: 9px; font-size: 11px; color: #7a7266; }
.lv-foot i { flex: 1; height: 2px; border-radius: 2px; background: linear-gradient(90deg, var(--fg) var(--p), color-mix(in srgb, var(--fg) 18%, transparent) var(--p)); }
.lv-save { cursor: pointer; font-size: 11.5px; font-weight: 700; color: #5a5348; white-space: nowrap; padding: 2px 8px; border-radius: 999px; box-shadow: inset 0 0 0 1px rgba(0,0,0,.18); }
.lv-save[aria-pressed=true] { color: var(--fg); box-shadow: inset 0 0 0 1px var(--fg); }
.lv-save[aria-disabled=true] { opacity: .5; }
@media (max-width: 600px) { .lv-text { -webkit-line-clamp: 3; font-size: 13px; line-height: 1.55; } .lv-bub { padding: 10px 12px 8px; gap: 3px; } }
.lv-next { cursor: pointer; font-size: 11.5px; font-weight: 700; color: var(--fg); white-space: nowrap; }
@keyframes lv-pop { from { opacity: 0; transform: translateY(8px) scale(.97); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .lv-bub { animation: none; } .lv-av { transition: none; } }
`;

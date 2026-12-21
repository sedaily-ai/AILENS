'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CAST, portraitOf } from '@/features/character-chat';
import { optimizedImageUrl } from '@/shared/lib/media/optimizedImage';

// 질문창 왼쪽의 "누가 답할까" 버튼 — 평소엔 작은 원형 아바타(기본은 길잡이 펭귄)만 보이고, 누르면 캐릭터 목록이 펼쳐진다.
// 기본(펭귄)을 고르면 선택이 풀린다(null). 아직 열리지 않은 캐릭터는 흐리게 보이되 누를 수 없다.
export function CharacterPicker({ selected, onSelect }: { selected: string | null; onSelect: (id: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const cur = CAST.find((c) => c.id === (selected ?? 'penguin')) ?? CAST[0];
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [open]);
  // 버튼 44px·펼친 목록 54px 원형 아바타라 표시 폭×3(54×3=162→200)만 받는다.
  const img = (id: string, fallback: string) => optimizedImageUrl(portraitOf(id) ?? fallback, 54 * 3);
  return (
    <div className="cpk" ref={box} style={{ ['--ac' as string]: cur.tone.fg }}>
      <style>{CSS}</style>
      <button type="button" className="cpk-btn" aria-haspopup="listbox" aria-expanded={open} aria-label={`답하는 캐릭터: ${cur.nickname}. 바꾸려면 누르세요`} onClick={() => setOpen(!open)} style={{ background: cur.tone.bg }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img(cur.id, cur.image)} alt="" draggable={false} className={portraitOf(cur.id) ? '' : 'cpk-flat'} />
        <span className="cpk-chev" aria-hidden><svg width="8" height="8" viewBox="0 0 8 8"><path d="M1 2.5 4 5.5 7 2.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
      </button>
      {open && (
        <div className="cpk-pop" role="listbox" aria-label="누구에게 물어볼까요?">
          <div className="cpk-head"><b>누구에게 물어볼까요?</b><Link href="/character-chat">전체 보기 →</Link></div>
          <div className="cpk-grid">
            {CAST.map((c) => {
              const on = c.id === cur.id;
              return (
                <button key={c.id} type="button" role="option" aria-selected={on} disabled={c.soon} className={`cpk-i${on ? ' is-on' : ''}${c.soon ? ' is-soon' : ''}`} style={{ ['--ac' as string]: c.tone.fg }} onClick={() => { onSelect(c.id === 'penguin' ? null : c.id); setOpen(false); }}>
                  <span className="cpk-face" style={{ background: c.tone.bg }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img(c.id, c.image)} alt="" draggable={false} className={portraitOf(c.id) ? '' : 'cpk-flat'} />
                  </span>
                  <em>{c.nickname}</em>
                  {c.soon && <small>곧 만나요</small>}
                  {c.guide && <small className="cpk-guide">길잡이</small>}
                </button>
              );
            })}
          </div>
          {selected && <Link className="cpk-intro" href={`/character-chat?v=char&e=${selected}`}>{cur.nickname} 소개 보기 →</Link>}
        </div>
      )}
    </div>
  );
}

const CSS = `
.cpk { position: relative; }
.cpk button.cpk-btn { position: relative; width: 44px; height: 44px; border-radius: 50%; border: 0; padding: 0; cursor: pointer; display: grid; place-items: center; box-shadow: 0 6px 14px -6px color-mix(in srgb, var(--ac) 65%, transparent), inset 0 0 0 1px rgba(255,255,255,.6); transition: transform .2s cubic-bezier(.2,.8,.2,1), box-shadow .2s ease; outline: none; -webkit-tap-highlight-color: transparent; }
.cpk button.cpk-btn:hover { transform: scale(1.06); }
.cpk button.cpk-btn:focus-visible { box-shadow: 0 0 0 3px rgba(255,255,255,.9), 0 0 0 5px var(--ac); }
.cpk-btn img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; object-position: center 18%; }
.cpk-btn img.cpk-flat, .cpk-face img.cpk-flat { object-fit: contain; padding: 4px; }
.cpk-chev { position: absolute; right: -3px; bottom: -3px; width: 17px; height: 17px; border-radius: 50%; background: #fff; color: #11223a; display: grid; place-items: center; box-shadow: 0 2px 6px -1px rgba(17,34,58,.35); }
.cpk-pop { position: absolute; left: -4px; top: calc(100% + 14px); width: min(404px, calc(100vw - 32px)); padding: 16px 14px 12px; border-radius: 24px; background: rgba(255,255,255,.97); -webkit-backdrop-filter: blur(24px); backdrop-filter: blur(24px); box-shadow: 0 30px 60px -20px rgba(17,34,58,.45), 0 0 0 1px rgba(255,255,255,.7) inset; transform-origin: 24px -8px; animation: cpk-in .2s cubic-bezier(.2,.8,.2,1) both; z-index: 40; color: #11223a; }
@media screen and (max-width: 639px) {
  .cpk .cpk-pop { left:-8px; width:min(404px, calc(100vw - 2 * var(--feed-gutter, 22px))); }
  .cpk .cpk-grid { grid-template-columns:repeat(5, minmax(0, 1fr)); }
  .cpk .cpk-i em { white-space:normal; overflow-wrap:anywhere; }
  .cpk .cpk-face { width:clamp(40px, 12vw, 54px); height:clamp(40px, 12vw, 54px); }
  .cpk .cpk-head a { display:inline-flex; align-items:center; min-height:44px; }
}
@media screen and (max-width: 374px) {
  .cpk .cpk-grid { grid-template-columns:repeat(3, minmax(0, 1fr)); }
}
@keyframes cpk-in { from { opacity: 0; transform: translateY(-6px) scale(.96); } to { opacity: 1; transform: none; } }
.cpk-pop::before { content: ''; position: absolute; top: -6px; left: 22px; width: 14px; height: 14px; background: rgba(255,255,255,.97); transform: rotate(45deg); border-radius: 3px; }
.cpk-head { display: flex; justify-content: space-between; align-items: baseline; padding: 0 6px 12px; }
.cpk-head b { font-size: 14px; font-weight: 800; letter-spacing: -.03em; }
.cpk-head a, .cpk-intro { font-size: 12px; color: rgba(17,34,58,.55); text-decoration: none; }
.cpk-head a:hover, .cpk-intro:hover { color: #11223a; }
.cpk-intro { display: block; text-align: center; padding: 10px 0 2px; border-top: 1px solid rgba(17,34,58,.08); margin-top: 8px; }
.cpk-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px 0; }
.cpk .cpk-i { display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 8px 2px 6px; border: 0; border-radius: 16px; background: none; color: inherit; cursor: pointer; font: inherit; position: relative; transition: background .15s ease; outline: none; }
.cpk .cpk-i:hover:not(:disabled) { background: rgba(17,34,58,.05); }
.cpk .cpk-i:focus-visible { background: rgba(17,34,58,.08); }
.cpk-face { width: 54px; height: 54px; border-radius: 50%; overflow: hidden; display: grid; place-items: center; box-shadow: 0 6px 12px -6px color-mix(in srgb, var(--ac) 60%, transparent); transition: transform .2s cubic-bezier(.2,.8,.2,1), box-shadow .2s ease; }
.cpk-face img { width: 100%; height: 100%; object-fit: cover; object-position: center 18%; }
.cpk-i.is-on .cpk-face { transform: scale(1.1); box-shadow: 0 12px 20px -8px color-mix(in srgb, var(--ac) 75%, transparent); }
.cpk-i em { font-style: normal; font-size: 11.5px; font-weight: 600; color: rgba(17,34,58,.7); white-space: nowrap; }
.cpk-i.is-on em { color: #11223a; font-weight: 800; }
.cpk-i small { font-size: 9.5px; font-weight: 700; color: rgba(17,34,58,.4); margin-top: -3px; }
.cpk-i small.cpk-guide { color: #2f7fd6; }
.cpk .cpk-i.is-soon { cursor: default; }
.cpk-i.is-soon .cpk-face { opacity: .3; filter: grayscale(1); box-shadow: none; }
.cpk-i.is-soon em { color: rgba(17,34,58,.38); }
`;

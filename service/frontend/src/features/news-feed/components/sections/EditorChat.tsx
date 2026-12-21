'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EDITORS } from '@ailens/domain';
import type { DayTake, LensId } from '../../lib/paperLenses';

// 에디터 자기소개 — 프로필을 누르면 대화 대신 소개(글 + 인사 음성)와 오늘 고른 줄만 보여 준다.
// 새 캐릭터 일러스트(/characters/<id>.webp, 캐릭터 챗과 같은 그림)를 쓴다.
export const portraitUrl = (id: string): string => `/characters/${id}.webp`;

export function EditorChat({ id, lines, hrefOf, onClose }: { id: LensId; lines: DayTake[]; hrefOf: (key: string) => string | null; onClose: () => void }) {
  const ed = EDITORS.find((e) => e.id === id);
  const closeRef = useRef<HTMLButtonElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    closeRef.current?.focus();
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', k); audio.current?.pause(); };
  }, [onClose]);

  if (!ed || typeof document === 'undefined') return null;
  const voice = () => {
    if (!ed.voice) return;
    if (playing) { audio.current?.pause(); setPlaying(false); return; }
    if (!audio.current) { audio.current = new Audio(ed.voice); audio.current.onended = () => setPlaying(false); }
    audio.current.currentTime = 0;
    audio.current.play().then(() => setPlaying(true), () => setPlaying(false));
  };

  return createPortal(
    <div className="ec-back" onClick={onClose}>
      <section className="ec" role="dialog" aria-modal="true" aria-label={`${ed.nickname} 소개`} onClick={(e) => e.stopPropagation()}>
        <button ref={closeRef} type="button" className="ec-x" onClick={onClose}>닫기 ×</button>
        <div className="ec-hero" style={{ background: ed.tone.bg }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={portraitUrl(id)} alt="" draggable={false} />
          <i />
        </div>
        <div className="ec-body">
          <div className="ec-who"><b>{ed.nickname}</b><small>{ed.name}</small></div>
          {lines.length > 0 && (
            <div className="ec-pick" style={{ background: ed.tone.bg, color: ed.tone.fg }}>
              <span className="ec-pk">이 지면에서 고른 {lines.length}문장</span>
              <ol>{lines.map((t, i) => { const h = hrefOf(t.key); return <li key={i}>{h ? <Link href={h} prefetch={false}>{t.text}</Link> : t.text}</li>; })}</ol>
            </div>
          )}
          <p className="ec-intro">{ed.intro.split('\n\n').map((t) => <span key={t}>{t}</span>)}</p>
          {ed.voice && <button type="button" className="ec-voice" onClick={voice}>{playing ? '■ 멈추기' : '▶ 인사 듣기'}</button>}
        </div>
      </section>
    </div>,
    document.body,
  );
}

export const EDITOR_CHAT_CSS = `
.ec-back { position: fixed; inset: 0; z-index: 9000; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(20,17,13,.5); backdrop-filter: blur(6px); }
.ec { position: relative; width: min(420px, 100%); max-height: 92vh; overflow-y: auto; display: flex; flex-direction: column; background: #faf8f3; border-radius: 22px; box-shadow: 0 24px 70px rgba(0,0,0,.4); scrollbar-width: thin; }
.ec-x { all: unset; position: absolute; top: 12px; right: 12px; z-index: 3; cursor: pointer; font-size: 12.5px; font-weight: 700; color: #1c1a17; background: rgba(255,255,255,.9); padding: 7px 12px; border-radius: 99px; }
.ec-x:focus-visible { outline: 2px solid #1c1a17; outline-offset: 2px; }
.ec-hero { position: relative; height: 280px; flex: none; }
.ec-hero img { width: 100%; height: 100%; object-fit: cover; object-position: center 14%; display: block; }
.ec-hero i { position: absolute; inset: 0; background: linear-gradient(transparent 62%, #faf8f3); }
.ec-body { padding: 0 22px 22px; margin-top: -26px; position: relative; display: flex; flex-direction: column; gap: 12px; }
.ec-who { display: flex; flex-direction: column; gap: 2px; }
.ec-who b { font-size: 22px; letter-spacing: -.02em; }
.ec-who small { font-size: 12.5px; color: #8a8172; }
.ec-intro { margin: 0; font-size: 15px; line-height: 1.7; letter-spacing: -.01em; word-break: keep-all; }
.ec-intro span { display: block; }
.ec-intro span + span { margin-top: 8px; }
.ec-voice { align-self: flex-start; height: 38px; padding: 0 18px; border: 0; border-radius: 99px; background: #1c1a17; color: #faf8f3; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
.ec-pick { margin: 4px 0 0; padding: 12px 14px; border-radius: 14px; font-size: 13.5px; line-height: 1.6; }
.ec-pk { display: block; font-size: 11.5px; font-weight: 800; opacity: .7; margin-bottom: 4px; }
.ec-pick ol { margin: 0; padding-left: 18px; list-style: decimal; }
.ec-pick li + li { margin-top: 8px; }
.ec-pick a { color: inherit; text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 1px; }
`;

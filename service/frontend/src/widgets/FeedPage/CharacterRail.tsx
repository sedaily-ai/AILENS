import Link from 'next/link';
import { CAST, portraitOf } from '@/features/character-chat';

// 질문창 바로 아래 얼굴 줄. 상자 없이 얼굴만 — 고르면 위 질문창이 그 캐릭터에게 묻는 모양으로 바뀐다(조립은 HomeIntro).
// 가로로 밀어 보는 줄이라 캐릭터가 늘어나도 그대로 쓴다. 고른 얼굴을 다시 누르면 선택이 풀린다.
export function CharacterRail({ selected, onSelect }: { selected: string | null; onSelect: (id: string | null) => void }) {
  return (
    <div className="ccr" aria-label="캐릭터에게 물어보기">
      <style>{CSS}</style>
      <div className="ccr-cap">
        <span>누구에게 물어볼까요?</span>
        {selected ? <Link href={`/character-chat?v=char&e=${selected}`}>소개 보기 →</Link> : <Link href="/character-chat">전체 보기 →</Link>}
      </div>
      <div className="ccr-rail" role="radiogroup" aria-label="질문할 캐릭터">
        {CAST.map((c) => {
          const on = selected === c.id;
          return (
            <button key={c.id} type="button" role="radio" aria-checked={on} disabled={c.soon} className={`ccr-i${on ? ' is-on' : ''}${selected && !on && !c.soon ? ' is-off' : ''}${c.soon ? ' is-soon' : ''}`} onClick={() => onSelect(on ? null : c.id)} style={{ ['--ac' as string]: c.tone.fg }}>
              <span className="ccr-face" style={{ background: c.tone.bg }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={portraitOf(c.id) ?? c.image} alt="" width={64} height={64} draggable={false} className={portraitOf(c.id) ? '' : 'ccr-flat'} />
              </span>
              <em>{c.nickname}</em>
              {c.guide && <i>길잡이</i>}
              {c.soon && <i className="ccr-soon">곧</i>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const CSS = `
.ccr { width: 100%; min-width: 0; max-width: 680px; margin: 18px auto 6px; color: #11223a; overflow: hidden; }
.ccr-cap { display: flex; justify-content: space-between; align-items: baseline; padding: 0 6px; margin-bottom: 10px; font-size: 12.5px; }
.ccr-cap span { font-weight: 700; letter-spacing: -.02em; color: rgba(17,34,58,.72); }
.ccr-cap a { color: rgba(17,34,58,.55); text-decoration: none; }
.ccr-cap a:hover { color: #11223a; }
.ccr-rail { display: flex; gap: 10px; overflow-x: auto; padding: 14px 6px 12px; scrollbar-width: none; justify-content: space-between; }
.ccr-rail::-webkit-scrollbar { display: none; }
.ccr .ccr-i { flex: none; width: 62px; display: flex; flex-direction: column; align-items: center; gap: 7px; background: none; border: 0; padding: 0; margin: 0; color: inherit; cursor: pointer; position: relative; font: inherit; outline: none; -webkit-tap-highlight-color: transparent; }
.ccr .ccr-i:focus, .ccr .ccr-i:focus-visible { outline: none; }
.ccr-face { width: 60px; height: 60px; border-radius: 50%; overflow: hidden; display: grid; place-items: center; box-shadow: 0 6px 14px -6px color-mix(in srgb, var(--ac) 55%, transparent); transition: transform .22s cubic-bezier(.2,.8,.2,1), box-shadow .22s ease, opacity .2s ease, filter .2s ease; }
.ccr-face img { width: 100%; height: 100%; object-fit: cover; object-position: center 18%; }
.ccr-face img.ccr-flat { object-fit: contain; padding: 5px; }
.ccr-i:hover .ccr-face { transform: translateY(-3px); }
.ccr-i:focus-visible .ccr-face { box-shadow: 0 8px 18px -6px color-mix(in srgb, var(--ac) 80%, transparent); transform: translateY(-2px); }
.ccr-i.is-on .ccr-face { transform: translateY(-2px) scale(1.12); box-shadow: 0 14px 24px -8px color-mix(in srgb, var(--ac) 75%, transparent); }
.ccr-i.is-on::after { content: ''; width: 5px; height: 5px; border-radius: 50%; background: var(--ac); margin-top: -2px; }
.ccr-i.is-off .ccr-face { opacity: .55; filter: saturate(.6); transform: scale(.94); }
.ccr .ccr-i.is-soon { cursor: default; }
.ccr-i.is-soon .ccr-face { opacity: .35; filter: grayscale(1); box-shadow: none; transform: none; }
.ccr-i.is-soon em { color: rgba(17,34,58,.4); }
.ccr-i i.ccr-soon { background: rgba(17,34,58,.55); box-shadow: none; }
.ccr-i em { font-style: normal; font-size: 11.5px; font-weight: 600; white-space: nowrap; color: rgba(17,34,58,.62); transition: color .2s ease; }
.ccr-i.is-on em { color: #11223a; font-weight: 800; }
.ccr-i i { position: absolute; top: -6px; right: -6px; font-style: normal; font-size: 9px; font-weight: 800; background: #2f7fd6; color: #fff; padding: 2px 6px; border-radius: 999px; box-shadow: 0 2px 6px -2px rgba(47,127,214,.6); }
@media (max-width: 700px) { .ccr-rail { justify-content: flex-start; padding-right: 20px; } }
`;

import Link from 'next/link';
import { CAST, portraitOf } from '@/features/character-chat';

// 홈 → "누구에게 물어볼까요?" 얼굴 줄. 얼굴을 고르면 위 질문창이 그 캐릭터에게 묻는 모양으로 바뀐다(조립은 HomeIntro).
// 가로로 밀어 보는 줄이라 캐릭터가 늘어나도 그대로 쓴다. 고른 얼굴을 다시 누르면 선택이 풀린다.
export function CharacterRail({ selected, onSelect }: { selected: string | null; onSelect: (id: string | null) => void }) {
  return (
    <section className="ccr" aria-label="캐릭터에게 물어보기">
      <style>{CSS}</style>
      <div className="ccr-head">
        <b>누구에게 물어볼까요?</b>
        {selected ? <Link href={`/character-chat?v=char&e=${selected}`}>소개 보기 →</Link> : <Link href="/character-chat">전체 보기 →</Link>}
      </div>
      <div className="ccr-rail" role="radiogroup" aria-label="질문할 캐릭터">
        {CAST.map((c) => {
          const on = selected === c.id;
          return (
            <button key={c.id} type="button" role="radio" aria-checked={on} className={`ccr-i${on ? ' is-on' : ''}${selected && !on ? ' is-dim' : ''}`} onClick={() => onSelect(on ? null : c.id)}>
              <span className="ccr-face" style={{ background: c.tone.bg, ['--ac' as string]: c.tone.fg }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={portraitOf(c.id) ?? c.image} alt="" width={84} height={84} draggable={false} className={portraitOf(c.id) ? '' : 'ccr-flat'} />
              </span>
              <em>{c.nickname}</em>
              {c.guide && <i>길잡이</i>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

const CSS = `
.ccr { margin: 16px auto 0; max-width: 960px; padding: 14px 0 12px 16px; border-radius: 22px; background: rgba(255,255,255,.62); border: 1px solid rgba(255,255,255,.8); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); color: #11223a; overflow: hidden; }
.ccr-head { display: flex; justify-content: space-between; align-items: baseline; padding-right: 16px; margin-bottom: 10px; }
.ccr-head b { font-size: 15px; font-weight: 800; letter-spacing: -.03em; }
.ccr-head a { font-size: 12.5px; color: #4b5563; text-decoration: none; white-space: nowrap; }
.ccr-head a:hover { color: #11223a; }
.ccr-rail { display: flex; gap: 12px; overflow-x: auto; padding: 8px 16px 4px 4px; scrollbar-width: none; }
.ccr-rail::-webkit-scrollbar { display: none; }
.ccr button.ccr-i { flex: none; width: 74px; display: flex; flex-direction: column; align-items: center; gap: 6px; background: none; border: 0; padding: 0; color: inherit; cursor: pointer; position: relative; transition: opacity .18s ease; font: inherit; }
.ccr-face { width: 72px; height: 72px; border-radius: 50%; overflow: hidden; box-shadow: 0 0 0 2px rgba(255,255,255,.9), 0 4px 12px -4px rgba(17,34,58,.25); transition: transform .18s ease, box-shadow .18s ease; display: grid; place-items: center; }
.ccr-face img { width: 100%; height: 100%; object-fit: cover; object-position: center 20%; }
.ccr-face img.ccr-flat { object-fit: contain; padding: 6px; }
.ccr-i:hover .ccr-face { transform: translateY(-3px); }
.ccr-i.is-on .ccr-face { box-shadow: 0 0 0 3px var(--ac, #11223a), 0 8px 18px -6px rgba(17,34,58,.4); transform: scale(1.06); }
.ccr-i.is-dim { opacity: .5; }
.ccr-i em { font-style: normal; font-size: 12.5px; font-weight: 700; white-space: nowrap; }
.ccr-i i { position: absolute; top: -5px; right: 0; font-style: normal; font-size: 9.5px; font-weight: 800; background: #2f7fd6; color: #fff; padding: 2px 6px; border-radius: 999px; }
@media (min-width: 900px) { .ccr { padding: 16px 0 14px 22px; } .ccr-head { padding-right: 22px; } .ccr-rail { gap: 16px; justify-content: space-between; } .ccr button.ccr-i { width: 86px; } .ccr-face { width: 82px; height: 82px; } }
`;

import Link from 'next/link';
import { CAST, portraitOf } from '@/features/character-chat';

// 홈 → 캐릭터 챗 입구. 질문창 바로 아래에서 "누구에게 물어볼까요?" — 길잡이(펭귄)가 맨 앞, 에디터 얼굴이 이어진다.
// 가로로 밀어 보는 줄이라 캐릭터가 늘어나도 그대로 쓴다. 얼굴을 누르면 그 캐릭터 소개 화면으로 간다.
export function CharacterRail() {
  return (
    <section className="ccr" aria-label="캐릭터에게 물어보기">
      <style>{CSS}</style>
      <div className="ccr-head">
        <b>오늘 뉴스, 누구에게 물어볼까요?</b>
        <Link href="/character-chat">전체 보기 →</Link>
      </div>
      <div className="ccr-rail">
        {CAST.map((c) => (
          <Link key={c.id} href={`/character-chat?v=char&e=${c.id}`} className="ccr-i">
            <span className="ccr-face" style={{ background: c.tone.bg, ['--ring' as string]: c.guide ? '#7fb5ee' : 'rgba(241,236,226,.18)' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={portraitOf(c.id) ?? c.image} alt="" width={64} height={64} draggable={false} className={portraitOf(c.id) ? '' : 'ccr-flat'} />
            </span>
            <em>{c.nickname}</em>
            {c.guide && <i>길잡이</i>}
          </Link>
        ))}
      </div>
    </section>
  );
}

const CSS = `
.ccr { margin: 16px 0 8px; padding: 16px 0 14px 18px; border-radius: 22px; background: #15130f; color: #f1ece2; overflow: hidden; }
.ccr-head { display: flex; justify-content: space-between; align-items: baseline; padding-right: 18px; margin-bottom: 12px; }
.ccr-head b { font-size: 15.5px; font-weight: 800; letter-spacing: -.03em; }
.ccr-head a { font-size: 12.5px; color: #b8b0a1; text-decoration: none; white-space: nowrap; }
.ccr-head a:hover { color: #f1ece2; }
.ccr-rail { display: flex; gap: 14px; overflow-x: auto; padding: 2px 18px 2px 0; scroll-snap-type: x proximity; scrollbar-width: none; -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 28px), transparent); mask-image: linear-gradient(to right, #000 calc(100% - 28px), transparent); }
.ccr-rail::-webkit-scrollbar { display: none; }
.ccr-i { flex: none; width: 66px; display: flex; flex-direction: column; align-items: center; gap: 6px; text-decoration: none; color: inherit; scroll-snap-align: start; position: relative; }
.ccr-face { width: 64px; height: 64px; border-radius: 50%; overflow: hidden; box-shadow: 0 0 0 2px var(--ring, rgba(241,236,226,.18)); transition: transform .18s ease; display: grid; place-items: center; }
.ccr-face img { width: 100%; height: 100%; object-fit: cover; object-position: center 20%; }
.ccr-face img.ccr-flat { object-fit: contain; padding: 6px; }
.ccr-i:hover .ccr-face, .ccr-i:focus-visible .ccr-face { transform: translateY(-3px) scale(1.04); }
.ccr-i em { font-style: normal; font-size: 12px; font-weight: 600; color: #e5ded0; white-space: nowrap; }
.ccr-i i { position: absolute; top: -4px; right: -2px; font-style: normal; font-size: 9.5px; font-weight: 800; background: #7fb5ee; color: #0c1b2e; padding: 2px 6px; border-radius: 999px; }
@media (min-width: 900px) { .ccr { padding: 18px 0 16px 24px; } .ccr-head { padding-right: 24px; } .ccr-rail { gap: 20px; } .ccr-i { width: 76px; } .ccr-face { width: 74px; height: 74px; } }
`;

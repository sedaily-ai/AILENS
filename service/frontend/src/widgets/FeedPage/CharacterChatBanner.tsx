import Link from 'next/link';
import { EDITORS } from '@ailens/domain';

// 홈 → 캐릭터 챗 입구. 지면 위에서 한 줄로 조용히, 에디터 얼굴 4명 + 한마디 + 버튼.
const FACES = EDITORS.slice(0, 4);

export function CharacterChatBanner() {
  return (
    <Link href="/character-chat" className="ccb" aria-label="캐릭터 챗으로 이동 — 에디터와 오늘 뉴스 이야기하기">
      <style>{CSS}</style>
      <span className="ccb-faces" aria-hidden>
        {FACES.map((e) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={e.id} src={e.image} alt="" width={40} height={40} draggable={false} style={{ background: e.tone.bg }} />
        ))}
      </span>
      <span className="ccb-tx">
        <small>캐릭터 챗</small>
        <b>오늘 뉴스, 에디터에게 물어보세요</b>
      </span>
      <span className="ccb-go">에디터 만나러 가기 →</span>
    </Link>
  );
}

const CSS = `
.ccb { display: flex; align-items: center; gap: 16px; margin: 14px 0 6px; padding: 12px 18px; border: 1px solid #1c1a17; background: rgba(250,248,243,.92); color: #1c1a17; text-decoration: none; }
.ccb:hover, .ccb:focus-visible { background: #fff; }
.ccb-faces { display: flex; flex: none; }
.ccb-faces img { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; border: 2px solid #faf8f3; margin-left: -10px; }
.ccb-faces img:first-child { margin-left: 0; }
.ccb-tx { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.ccb-tx small { font-size: 11.5px; color: #8a8172; }
.ccb-tx b { font-size: 16px; letter-spacing: -.02em; font-family: var(--font-serif, 'Noto Serif KR', serif); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ccb-go { flex: none; font-size: 13px; background: #1c1a17; color: #faf8f3; padding: 9px 16px; border-radius: 999px; }
@media (max-width: 600px) { .ccb { padding: 10px 12px; gap: 10px; } .ccb-go { display: none; } .ccb-faces img { width: 34px; height: 34px; } }
`;

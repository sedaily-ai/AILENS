import Link from 'next/link';
import { EDITORS } from '@ailens/domain';
import { CAST_IDS, portraitOf } from '@/features/character-chat';

// 홈 → 캐릭터 챗 입구. 지면 위에서 한 줄로 조용히, 에디터 얼굴 4명 + 한마디 + 버튼.
const FACES = EDITORS.filter((e) => CAST_IDS.includes(e.id));

export function CharacterChatBanner() {
  return (
    <Link href="/character-chat" className="ccb" aria-label="캐릭터 챗으로 이동 — 에디터와 오늘 뉴스 이야기하기">
      <style>{CSS}</style>
      <span className="ccb-faces" aria-hidden>
        {FACES.map((e) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={e.id} src={portraitOf(e.id) ?? e.image} alt="" width={40} height={40} draggable={false} style={{ background: e.tone.bg }} />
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
.ccb { display: flex; align-items: center; gap: 16px; margin: 16px 0 8px; padding: 14px 16px 14px 18px; border-radius: 22px; background: #15130f; color: #f1ece2; text-decoration: none; transition: transform .15s ease; }
.ccb:hover, .ccb:focus-visible { transform: translateY(-1px); }
.ccb-faces { display: flex; flex: none; }
.ccb-faces img { width: 42px; height: 42px; border-radius: 50%; object-fit: cover; border: 2px solid #15130f; margin-left: -12px; }
.ccb-faces img:first-child { margin-left: 0; }
.ccb-tx { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ccb-tx small { font-size: 11.5px; color: #d9b45a; font-weight: 600; }
.ccb-tx b { font-size: 16px; font-weight: 800; letter-spacing: -.03em; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ccb-go { flex: none; font-size: 13px; font-weight: 700; background: #f1ece2; color: #15130f; padding: 10px 16px; border-radius: 999px; }
@media (max-width: 600px) { .ccb { padding: 12px 14px; gap: 12px; } .ccb-go { display: none; } .ccb-faces img { width: 36px; height: 36px; } }
`;

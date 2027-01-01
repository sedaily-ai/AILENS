import type { ChatStory, EditorTopics } from '../types';
import { CAST } from './cast';

const EDITOR_CAST = CAST.filter((c) => !c.guide && !c.soon);

/**
 * 에디터마다 "지금 이야기 중인 주제"를 정한다.
 * 취향 분류가 있는 에디터는 호출부가 넘긴 picks(에디터 id → {사안 id, 한 줄})를 먼저 쓰고,
 * 나머지는 메인 에디터로 배정된 사안만 맡는다. 한 사안은 한 에디터만 맡는다.
 */
export function pickTopics(stories: ChatStory[], picks: Record<string, { storyId: string; line: string }>): EditorTopics {
  const out: EditorTopics = {};
  const used = new Set<string>();
  for (const e of EDITOR_CAST) {
    const p = picks[e.id];
    if (p && stories.some((s) => s.id === p.storyId)) { out[e.id] = p; used.add(p.storyId); }
  }
  // 취향 분류가 없는 에디터는 자기 분야로 배정된 사안이 있을 때만 맡는다. 억지로 남는 사안을 붙이지 않는다(없으면 비워 두고 화면이 "오늘은 이야기 없음"으로 보인다).
  for (const e of EDITOR_CAST) {
    if (out[e.id]) continue;
    const s = stories.find((x) => x.mainEditor === e.id && !used.has(x.id));
    if (!s) continue;
    out[e.id] = { storyId: s.id, line: s.bullets[0] ?? s.deck ?? s.headline };
    used.add(s.id);
  }
  // 길잡이는 분야 사안을 맡지 않고 오늘 지면의 대표 사안을 안내한다. 첫 화면 카드가 같은 기사로 겹쳐 보이지 않게,
  // 다른 에디터가 맡지 않은 사안 중 맨 앞을 쓰고 모두 맡았을 때만 맨 앞 사안을 함께 쓴다.
  const lead = stories.find((x) => !used.has(x.id)) ?? stories[0];
  if (lead) for (const g of CAST.filter((c) => c.guide)) out[g.id] = { storyId: lead.id, line: lead.deck || lead.headline };
  return out;
}

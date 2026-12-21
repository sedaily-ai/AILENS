import { EDITORS } from '@ailens/domain';
import type { ChatStory, EditorTopics } from '../types';

/**
 * 에디터마다 "지금 이야기 중인 주제"를 정한다.
 * 취향 분류가 있는 에디터는 호출부가 넘긴 picks(에디터 id → {사안 id, 한 줄})를 먼저 쓰고,
 * 나머지는 메인 에디터로 배정된 사안, 그다음 아직 안 쓰인 사안 순으로 채운다. 한 사안은 가능하면 한 에디터만 맡는다.
 */
export function pickTopics(stories: ChatStory[], picks: Record<string, { storyId: string; line: string }>): EditorTopics {
  const out: EditorTopics = {};
  const used = new Set<string>();
  for (const e of EDITORS) {
    const p = picks[e.id];
    if (p && stories.some((s) => s.id === p.storyId)) { out[e.id] = p; used.add(p.storyId); }
  }
  for (const e of EDITORS) {
    if (out[e.id]) continue;
    const s = stories.find((x) => x.mainEditor === e.id && !used.has(x.id)) ?? stories.find((x) => !used.has(x.id)) ?? stories.find((x) => x.mainEditor === e.id) ?? stories[0];
    if (!s) continue;
    out[e.id] = { storyId: s.id, line: s.bullets[0] ?? s.deck ?? s.headline };
    used.add(s.id);
  }
  return out;
}

import { OPEN_CAST } from './cast';
import { isLifeId, LIFE_TITLE } from './lifeQuestions';
import { characterCount, MESSAGE_LIMIT } from './questionRequest';
import { editorName } from './editorTheme';
import { convoKey, type Convo } from './localHistory';

function validTime(value: number) {
  return Number.isFinite(value) && !Number.isNaN(new Date(value).getTime());
}

export const DRAFTS_KEY = 'cc-drafts';
export type Draft = Pick<Convo, 'editor' | 'storyId' | 'at'> & { text: string };
export type Drafts = Record<string, Draft>;

export function loadDrafts(): Drafts {
  try {
    const drafts = JSON.parse(sessionStorage.getItem(DRAFTS_KEY) ?? '{}') as Drafts;
    return Object.fromEntries(Object.entries(drafts).filter(([key, d]) =>
      d && typeof d.editor === 'string' && typeof d.storyId === 'string'
      && key === convoKey(d.storyId, d.editor) && validTime(d.at)
      && typeof d.text === 'string' && d.text.trim() && characterCount(d.text.trim()) <= MESSAGE_LIMIT * 2));
  } catch { return {}; }
}

export function updateDraft(drafts: Drafts, draft: Draft): Drafts {
  const key = convoKey(draft.storyId, draft.editor);
  const next = { ...drafts };
  if (draft.text) next[key] = draft;
  else delete next[key];
  return next;
}

export function threadRows(
  convos: Record<string, Convo>, pending: Record<string, Convo>, drafts: Drafts,
  headlineOf: (id: string) => string | undefined, query: string,
) {
  const needle = query.trim().toLowerCase();
  const matches = (s: string) => s.toLowerCase().includes(needle);
  const keys = new Set([...Object.keys(convos), ...Object.keys(pending), ...Object.keys(drafts)]);
  return [...keys].flatMap(key => {
    const convo = pending[key] ?? convos[key];
    const draft = drafts[key];
    const { editor, storyId } = convo ?? draft;
    const member = OPEN_CAST.find(e => e.id === editor);
    const current = isLifeId(storyId) ? convo?.headline ?? draft?.text ?? LIFE_TITLE : headlineOf(storyId);
    if (!member || (!current && !convo)) return [];
    const headline = current ?? convo.headline ?? '지난 대화';
    const name = editorName(member);
    const text = current ? draft?.text.trim() : undefined;
    const msgs = convo?.msgs ?? [];
    const found = needle ? msgs.findLast(m => matches(m.text)) : undefined;
    if (needle && !found && ![name, member.nickname, headline, text ?? ''].some(matches)) return [];
    const status = !current ? '기록만 보기' : pending[key] ? '답변 중' : text ? '작성 중' : '';
    const preview = found?.text ?? (pending[key] ? undefined : text) ?? msgs.at(-1)?.text ?? '';
    if (!preview && !convo) return [];
    return [{
      key, editor, storyId, member, name, headline, status, preview,
      at: Math.max(convo && validTime(convo.at) ? convo.at : 0, text ? draft.at : 0),
    }];
  }).sort((a, b) => b.at - a.at);
}

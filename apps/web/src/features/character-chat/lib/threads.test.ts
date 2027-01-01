import { afterEach, expect, it, vi } from 'vitest';
import { convoKey, type Convo } from './localHistory';
import { loadDrafts, threadRows, updateDraft } from './threads';

const draft = { storyId: 'a', editor: 'haeun', text: '임시 질문', at: 30 };
const key = convoKey('a', 'haeun');
const draftMap = { [key]: draft };
const thread: Convo = {
  storyId: 'a', editor: 'haeun', at: 10, headline: '기존 제목',
  msgs: [{ role: 'user', text: 'ETF란?' }, { role: 'editor', text: '답변입니다' }],
};
const convos = { [key]: thread };
const title = () => '새 제목';
afterEach(() => vi.unstubAllGlobals());

it('같은 기사라도 에디터별로 초안을 나누고 해당 초안만 지운다', () => {
  const other = { ...draft, editor: 'junseo' };
  const entries = updateDraft(draftMap, other);
  expect(updateDraft(entries, { ...draft, text: '' })).toEqual({ 'a::junseo': other });
  expect(draftMap[key]).toEqual(draft);
});

it('깨진 키와 비어 있는 초안은 복원하지 않는다', () => {
  vi.stubGlobal('sessionStorage', { getItem: () => JSON.stringify({
    ...draftMap, broken: draft, 'b::haeun': { ...draft, storyId: 'b', text: ' ' },
  }) });
  expect(loadDrafts()).toEqual(draftMap);
  vi.stubGlobal('sessionStorage', { getItem: () => { throw new Error('blocked'); } });
  expect(loadDrafts()).toEqual({});
});

it('초안과 대화를 한 줄로 합치고, 에디터·기사·이전 문답도 검색한다', () => {
  for (const query of ['하은', '이야기꾼', '새 제목', '임시', '답변']) {
    expect(threadRows(convos, {}, draftMap, title, query)).toHaveLength(1);
  }
  expect(threadRows(convos, {}, draftMap, title, ' etf ')[0].preview).toBe('ETF란?');
  expect(threadRows(convos, {}, draftMap, title, '미등록')).toEqual([]);
  expect(threadRows(convos, {}, draftMap, title, '')[0]).toMatchObject({ at: 30, status: '작성 중', preview: draft.text });
});

it('답변 대기 중에는 최신 질문을 보이고 다른 방의 기록을 유지한다', () => {
  const pending = { [key]: { ...thread, at: 40, msgs: [...thread.msgs, { role: 'user' as const, text: '새 질문' }] } };
  const history = { ...convos, 'b::junseo': { ...thread, editor: 'junseo', storyId: 'b', at: 20 } };
  const rows = threadRows(history, pending, draftMap, title, '');
  expect(rows.map(row => row.key)).toEqual([key, 'b::junseo']);
  expect(rows[0]).toMatchObject({ status: '답변 중', preview: '새 질문' });
});

it('기사가 사라지면 읽기 전용 기록만 표시하고 복구할 수 없는 초안은 숨긴다', () => {
  expect(threadRows({}, {}, draftMap, () => undefined, '')).toEqual([]);
  expect(threadRows(convos, {}, draftMap, () => undefined, '')[0])
    .toMatchObject({ status: '기록만 보기', headline: '기존 제목', preview: '답변입니다' });
});

it('잘못된 날짜가 들어간 기존 대화는 시간 없이 표시한다', () => {
  const records = { [key]: { ...thread, at: 1e20 } };
  expect(threadRows(records, {}, {}, title, '')[0].at).toBe(0);
});

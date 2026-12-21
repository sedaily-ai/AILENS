import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConvos, loadSavedStories, readList, recentHistory, type Msg } from './localHistory';

const question: Msg = { role: 'user', text: '언제부터 바뀌나요?' };
const answer: Msg = { role: 'editor', text: '기사에 나온 날짜를 볼게요.' };

afterEach(() => vi.unstubAllGlobals());

describe('에디터 톡 기록', () => {
  it('로그인 안내와 실패한 질문을 다음 대화의 근거에서 제외한다', () => {
    expect(recentHistory([
      question, answer, question, { ...answer, failure: 'login' },
      question, { ...answer, notice: '로그인 필요' }, question, { ...answer, failure: 'retry' },
    ])).toEqual([question, answer]);
  });

  it('최신 세 번의 문답만 다음 질문과 함께 보낸다', () => {
    const first = { ...question, text: '처음 질문' };
    const rest = [question, answer, question, answer, question, answer];
    expect(recentHistory([first, answer, ...rest])).toEqual(rest);
  });

  it('제목이 없던 기존 기록도 읽고 깨진 항목만 건너뛴다', () => {
    const old = { storyId: 'a', editor: 'haeun', at: 1, msgs: [question, answer] };
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ 'a::haeun': old, missing: null }) });
    expect(loadConvos()).toEqual({ 'a::haeun': old });
  });

  it('저장소를 차단한 브라우저에서도 빈 목록으로 시작한다', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw Error('blocked'); } });
    expect(loadSavedStories()).toEqual([]);
    expect(loadConvos()).toEqual({});
    expect(readList('cc-likes')).toEqual([]);
  });
});

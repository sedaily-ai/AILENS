import { expect, it } from 'vitest';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { storyQuestions } from './storyQuestions';

const lens = (paragraphs: string[], keywords: { term: string; explain: string }[] = []) => ({
  id: 'a', headline: '제목', date: '2026-12-31', lenses: [{ label: '레터', format: 'letter', question: '', bullets: [], keywords, paragraphs }],
}) as unknown as CmsLens;

it('소제목으로 질문을 만들고 투표는 쓰지 않는다', () => {
  expect(storyQuestions(lens([
    '첫 문단입니다.', '◾ 멀티 모드란 무엇인가', '설명입니다.', '◾ 모델별 전환 폭', '설명입니다.', '◾ 밝기 20% 향상된 패널', '설명입니다.',
    '◾ 투표: 무엇이 중요합니까', '① 가 ② 나 ③ 다',
  ]))).toEqual(['멀티 모드란 무엇인가요?', '‘모델별 전환 폭’은 어떤 내용인가요?', '‘밝기 20% 향상된 패널’은 어떤 내용인가요?']);
});
it('소제목이 모자라면 기사에 나온 용어와 핵심을 묻고, 본문이 없으면 비운다', () => {
  expect(storyQuestions(lens(['카브아웃 거래가 늘었습니다.', '◾ 환경 분야로 확장', '설명입니다.'],
    [{ term: '카브아웃', explain: '사업부 매각' }, { term: '없는말', explain: 'x' }]))).toEqual([
    '‘환경 분야로 확장’은 어떤 내용인가요?', '기사에 나온 ‘카브아웃’은 무슨 뜻인가요?', '이 기사의 핵심은 무엇인가요?']);
  expect(storyQuestions(lens([]))).toEqual([]);
});

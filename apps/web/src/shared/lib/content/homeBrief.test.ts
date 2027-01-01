import { expect, it } from 'vitest';
import type { CmsLens } from '@/shared/lib/api/cmsPostTypes';
import { articleSummary } from './articleSummary';
import { homeBrief } from './homeBrief';

const post = (over: object = {}) => ({
  id: 'a', headline: '제목', date: '2026-12-31', lenses: [
    { label: '레터', bullets: ['회사가 공장을 **새로** 짓기로 했습니다.'], paragraphs: [
      '회사가 30일 공장을 새로 짓는다고 밝혔습니다. 투자액은 2조 원입니다. 셋째 문장입니다.',
      '◾ 투자 배경', '이는 앞 문장이 있어야 읽히는 설명으로 보기에 해당합니다. 회사는 내년 상반기에 부지를 확정할 계획입니다.',
      '◾ 투표: 질문', '① 가 ② 나 ③ 다',
    ] },
    { label: '웹툰', images: [{ url: 'https://e.com/1.webp', caption: '대사' }, { url: 'https://e.com/2.webp' }] },
    { label: '팟캐스트', media_url: 'https://e.com/a.mp3' },
    { label: '영상', video_url: '' },
  ], ...over,
}) as unknown as CmsLens;

it('발행된 문장만으로 요약·본문·투표·형식을 만든다', () => {
  const brief = homeBrief(post());
  expect(brief.body).toEqual(['회사가 30일 공장을 새로 짓는다고 밝혔습니다.', '투자액은 2조 원입니다.']);
  // 요약은 기사 페이지의 'LENS 요약'과 같은 한 줄이다.
  expect(brief.summary).toBe(articleSummary(post()));
  expect(brief.summary).toBe('회사가 공장을 **새로** 짓기로 했습니다.');
  expect(brief.poll?.choices).toEqual(['가', '나', '다']);
  expect(brief).toMatchObject({ cuts: 2, cut: { url: 'https://e.com/1.webp', caption: '대사' }, audio: 'https://e.com/a.mp3', video: null });
});
it('형식이 하나도 없어도 빈 값으로 돌려준다', () => {
  expect(homeBrief(post({ lenses: [] }))).toMatchObject({ summary: null, body: [], poll: null, cuts: 0, cut: null, audio: null, video: null });
});

import { expect, it } from 'vitest';
import type { CmsLensItem } from '@/shared/lib/api/cmsPostTypes';
import { initialFormatIndex, visibleLensFormats } from './visibleLensFormats';

const items: CmsLensItem[] = [
  { label: '레터', question: '', bullets: ['요약'] },
  { label: '웹툰', question: '제목만', bullets: ['대사'], images: [{ url: ' ', caption: '' }] },
  { label: '팟캐스트', question: '', bullets: [], media_url: '/a.mp3' },
  { label: '영상', question: '준비 중', bullets: [], video_url: null, transcript: '원고' },
];
it('빈 웹툰과 영상은 숨기고 원래 번호와 형식 링크를 보존한다', () => {
  expect(visibleLensFormats(items)).toEqual([items[0], items[2]]);
  for (const query of ['?v=2', '?v=4', '?format=video', '?format=webtoon']) {
    expect(initialFormatIndex(items, query)).toBe(0);
  }
  expect(initialFormatIndex(items, '?v=3')).toBe(1);
  expect(initialFormatIndex(items, '?format=podcast')).toBe(1);
});
it('실제 미디어와 읽을 수 있는 팟캐스트 대본은 유지한다', () => {
  const restored = [items[0], { ...items[1], images: [{ url: '/1.webp', caption: '' }] },
    { ...items[2], media_url: null, transcript: '대본' }, { ...items[3], video_url: '/v.mp4' }];
  expect(visibleLensFormats(restored)).toEqual(restored);
  expect(visibleLensFormats([])).toEqual([]);
});

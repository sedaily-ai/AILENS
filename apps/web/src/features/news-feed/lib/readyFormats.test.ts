import { expect, it } from 'vitest';
import type { CmsLens } from '@/shared/lib/api/cmsPostTypes';
import { completeFirst, readyFormats } from './readyFormats';

const post = (id: string, missing: 'cut' | 'video' | null = null) => ({
  id, lenses: [{ label: '레터' }, { label: '웹툰' }, { label: '팟캐스트' }, { label: '영상' }],
  brief: { cut: { url: 'c' }, audio: 'a', video: 'v', ...(missing && { [missing]: null }) },
}) as unknown as CmsLens;
const ids = (posts: CmsLens[]) => posts.map((p) => p.id).join('');

it('네 형식을 갖춘 글이 앞에 오고, 빠진 글은 지면 순서대로 뒤에 남는다', () => {
  expect(ids(completeFirst([post('a', 'cut'), post('b'), post('c', 'video'), post('d')]))).toBe('bdac');
});
it('모두 갖췄거나 하나도 없으면 지면 순서 그대로다', () => {
  expect(ids(completeFirst([post('a'), post('b')]))).toBe('ab');
  expect(ids(completeFirst([post('a', 'cut'), post('b', 'video')]))).toBe('ab');
});
it('없는 형식은 탭 목록에서 빠진다', () => {
  expect(readyFormats(post('a', 'cut'))).toEqual(['letter', 'podcast', 'video']);
});

it('오늘 레터와 카드가 어제 네 형식 기사보다 먼저 보이고 원본 순서는 보존된다', () => {
  const items = [
    { ...post('a'), date: '2026-12-31' },
    { ...post('b', 'video'), date: '2027-01-01' },
    { ...post('c'), date: '2027-01-01' },
  ];
  expect(ids(completeFirst(items))).toBe('cba');
  expect(ids(items)).toBe('abc');
});

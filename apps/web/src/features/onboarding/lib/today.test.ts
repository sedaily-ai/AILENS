import { it, expect } from 'vitest';
import { todayView } from './today';
import { initialFormatIndex } from '@/shared/lib/content/visibleLensFormats';

const lens = { id: 'today', date: '2027-01-02', category: '경제', lenses: [
  { label: '레터', question: '', bullets: ['요약'] },
  { label: '팟캐스트', question: '', bullets: [], media_url: '/audio.mp3' },
] };
it('웹툰이 누락돼도 선택한 팟캐스트를 기사 탭에서 연다', () => {
  const view = todayView(lens, 2);
  expect(view?.href).toMatch(/\/2027\/01\/02\/today\?format=podcast$/);
  expect(initialFormatIndex(lens.lenses, new URL(view!.href, 'https://example.org').search)).toBe(1);
  expect(todayView(lens, 1)).toBeNull();
  expect(todayView(null, 0)).toBeNull();
});

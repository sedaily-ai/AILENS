import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { homeEdition } from '@/shared/lib/content/homeEdition';
import { LensPreviewSection } from './LensPreviewSection';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push() {}, prefetch() {} }), usePathname: () => '/', useSearchParams: () => new URLSearchParams() }));

const sections = ['전체', '증권', '산업', '시그널'];
const issue = (date: string) => sections.flatMap((paper_section) => [0, 1, 2, 3].map((display_order) => ({
  id: `${date}-${paper_section}-${display_order}`, slug: 's', date, paper_section, display_order, headline: `기사 ${display_order}`, category: '경제', lenses: [],
}) as unknown as CmsLens));
// 2027-01-01(금)은 새해 휴간, 01-03은 일요일.
const old = ['2026-12-31', '2026-12-30', '2026-12-29'].flatMap(issue);
const dateOn = (posts: CmsLens[], kst: string) => {
  const { posts: initialItems, rest: restDay } = homeEdition(posts, new Date(`${kst}:00+09:00`));
  return renderToStaticMarkup(createElement(LensPreviewSection, { initialItems, restDay })).match(/<time dateTime="[^"]+"><span[^>]*>([^<]+)/)?.[1];
};

test('오늘 날짜가 아니라 보이는 기사의 지면 날짜를 쓴다', () => {
  expect(dateOn(old, '2026-12-31T09:00')).toBe('2026년 12월 31일 목요일 지면');
  expect(dateOn(old, '2027-01-01T00:10')).toBe('2026년 12월 31일 목요일 지면');
});
test('신문이 안 나오는 날에는 마지막 지면 날짜가 그대로 남는다', () => {
  for (const at of ['2027-01-01T13:00', '2027-01-02T13:00', '2027-01-03T10:00']) expect(dateOn(old, at)).toBe('2026년 12월 31일 목요일 지면');
  const news = { id: 'n', date: '2027-01-01', paper_section: null, headline: '새 소식', lenses: [] } as unknown as CmsLens;
  expect(dateOn([news, ...old], '2027-01-01T13:00')).toBe('2026년 12월 31일 목요일 지면');
});
test('새 지면이 올라오면 날짜도 함께 바뀐다', () => {
  expect(dateOn([...issue('2027-01-02'), ...old], '2027-01-02T07:10')).toBe('2027년 1월 2일 토요일 지면');
});

test('지난 지면의 날짜 선택기를 유지하고 홈 전용 이동 버튼은 만들지 않는다', () => {
  const html = renderToStaticMarkup(createElement(LensPreviewSection, {
    initialItems: old, variant: 'archive', headerAction: createElement('button', null, '날짜 고르기'),
  }));
  expect(html).toContain('날짜 고르기');
  expect(html).toContain('지난 지면');
  expect(html).toContain('sp-lead-h');
  expect(html).not.toContain('이전 지면 보기');
});

test('최신 지면에서도 복귀 버튼 자리를 유지하고 후속 기사 수에 맞게 배치한다', () => {
  const date = '2027-01-01';
  for (const count of [0, 1, 2, 3]) {
    const initialItems = issue(date).slice(0, count + 1);
    const html = renderToStaticMarkup(createElement(LensPreviewSection, { initialItems, paperDates: [date, '2026-12-31'] }));
    expect(html).toMatch(/<button[^>]*disabled[^>]*>최신 지면<\/button>/);
    if (count) expect(html).toContain(`data-count="${count}"`);
    else expect(html).not.toContain('data-count=');
  }
});

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { PaperDateNav } from '@/shared/ui/navigation/PaperDateNav';

const dates = ['2027-01-04', '2027-01-01', '2026-12-31'];
const nav = (date: string) => renderToStaticMarkup(createElement(PaperDateNav, { date, dates }));

it('연도와 휴간일을 넘어 발행한 날짜로 이동한다', () => {
  const html = nav('2027-01-01');
  expect(html).toContain('href="/paper/2026-12-31"');
  expect(html).toContain('href="/paper/2027-01-04"');
  expect(html).toContain('달력으로 날짜 선택');
  expect(nav(dates[0])).not.toContain('rel="next"');
  expect(nav(dates[2])).not.toContain('rel="prev"');
});

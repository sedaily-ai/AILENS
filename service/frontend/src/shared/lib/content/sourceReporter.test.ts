import { afterEach, expect, it, vi } from 'vitest';
import { fetchSourceReporters, parseReporters } from './sourceReporter';

const page = (author: unknown) => `<script type="application/ld+json">{"@type":"BreadcrumbList"}</script><script type="application/ld+json">${JSON.stringify({ '@type': 'NewsArticle', author })}</script>`;
const person = (name: string, jobTitle?: string) => ({ '@type': 'Person', name, jobTitle });
afterEach(() => vi.unstubAllGlobals());

it('원문에 적힌 기자를 모두, 적힌 직함대로 보인다', () => {
  expect(parseReporters(page([person('홍길동', '기자'), person('김철수', '기자')]))).toBe('홍길동·김철수 기자');
  expect(parseReporters(page([person('홍길동', '기자'), person('김철수', '특파원')]))).toBe('홍길동 기자, 김철수 특파원');
  expect(parseReporters(page(person('홍길동 가나증권 선임연구원')))).toBe('홍길동 가나증권 선임연구원');
  expect(parseReporters('<div class="view_top">\n<ul>\n<li>홍길동 기자</li>')).toBe('홍길동 기자');
});

it('이름이 없으면 비운다', () => {
  expect(parseReporters(page({ '@type': 'Organization', name: '서울경제' }))).toBeNull();
  expect(parseReporters('<script type="application/ld+json">{깨짐</script><p>본문 속 홍길동 기자</p>')).toBeNull();
});

it('서울경제 원문만 읽고, 읽지 못하면 비운다', async () => {
  const get = vi.fn(async () => { throw new Error('down'); });
  vi.stubGlobal('fetch', get);
  expect(await fetchSourceReporters('https://example.com/article/1')).toBeNull();
  expect(get).not.toHaveBeenCalled();
  expect(await fetchSourceReporters('https://www.sedaily.com/article/1')).toBeNull();
});

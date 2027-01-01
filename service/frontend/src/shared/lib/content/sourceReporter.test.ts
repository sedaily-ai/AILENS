import { afterEach, expect, it, vi } from 'vitest';
import { fetchSourceCredits, fetchSourceReporters, parseReporters } from './sourceReporter';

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

it('원문에 명시된 전문 분야와 서울경제 프로필만 기자에게 연결한다', async () => {
  const authors = [
    { ...person('김기자', '기자'), url: 'https://www.sedaily.com/reporter/1', knowsAbout: '기업 공시' },
    { ...person('박기자'), url: 'https://www.sedaily.com.example.org/reporter/1' },
  ];
  vi.stubGlobal('fetch', vi.fn(async () => new Response(page(authors))));
  const credits = await fetchSourceCredits('https://www.sedaily.com/article/1');
  expect(credits?.authors[0]).toMatchObject({ url: authors[0].url, expertise: '기업 공시' });
  expect(credits?.authors[1].url).toBeUndefined();
});

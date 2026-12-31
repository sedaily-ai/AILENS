import { expect, it } from 'vitest';
import { pickedLineHref, pickedLineOf } from './pickedLine';

it('고른 문장을 주소에 담았다가 그대로 꺼낸다', () => {
  const line = '응답자 42.5%는 전월세 가격이 5% 이상 오를 것으로 내다봤습니다';
  const href = pickedLineHref('/property/2026/12/31/a', line);
  expect(href.startsWith('/property/2026/12/31/a#line=')).toBe(true);
  expect(pickedLineOf(href.slice(href.indexOf('#')))).toBe(line);
});
it('다른 주소나 깨진 값은 무시한다', () => {
  for (const hash of ['', '#lens-ch-1', '#line=', '#line=%E0%A4%A']) expect(pickedLineOf(hash)).toBeNull();
});

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from 'vitest';
import { newspaperImageUrl, newspaperLargeUrl } from './birthdayNewspaper';

const readConfiguredWidths = () => {
  const config = readFileSync(path.join(process.cwd(), 'next.config.ts'), 'utf8');
  const device = config.match(/deviceSizes:\s*\[([^\]]+)\]/)?.[1] ?? '';
  const image = config.match(/imageSizes:\s*\[([^\]]+)\]/)?.[1] ?? '';
  return [device, image].flatMap((list) => list.split(',').map((v) => Number(v.trim())).filter((n) => Number.isFinite(n) && n > 0));
};

test('확대 지면 주소는 next.config의 images 설정 폭만 요청한다', () => {
  const url = new URL(newspaperLargeUrl('1995-05-17'), 'https://example.test');
  expect(url.pathname).toBe('/_next/image');
  expect(url.searchParams.get('url')).toBe(`https://ailens.sedaily.ai${newspaperImageUrl('1995-05-17')}`);
  expect(url.searchParams.get('q')).toBe('75');
  const w = Number(url.searchParams.get('w'));
  // 1920처럼 설정 목록 밖의 폭은 /_next/image가 400을 돌려준다.
  expect(readConfiguredWidths()).toContain(w);
  expect(w).toBe(1600);
});

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { MemoryNav } from './MemoryNav';

const tabs = [
  ['maker','타임머신','/timemachine'],
  ['memories','그때 그 시절','/timemachine/memories'],
  ['vault','내 보관함','/timemachine/my'],
] as const;

it.each(tabs)('%s 화면에서 세 탭 순서를 유지하고 현재 화면만 표시한다', (current, label, path) => {
  const html = renderToStaticMarkup(createElement(MemoryNav, {current}));
  const links = html.split('<nav ')[1].match(/<a [^>]+>[^<]+<\/a>/g) ?? [];
  expect(links.map(link=>link.split('>')[1].split('<')[0])).toEqual(tabs.map(t=>t[1]));
  const selected = links.filter(link=>link.includes('aria-current="page"'));
  expect(selected).toHaveLength(1);
  expect(selected[0]).toContain('href="' + path + '"');
  expect(selected[0]).toContain(label);
});

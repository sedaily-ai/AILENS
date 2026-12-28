import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseLetterBlocks } from '@ailens/domain';
import editions from './dec28.json';

it('노동생산성 레터의 두 비교가 각각 한 문단에 연결된다', () => {
  const entry = editions['20131320'];
  const blocks = parseLetterBlocks(entry.paragraphs);
  const charts = entry.illustrations.map(({file, index}) => {
    expect(blocks.filter(b => b.type === 'p' && b.text === entry.paragraphs[index])).toHaveLength(1);
    return readFileSync('public/letters/20261228/' + file, 'utf8');
  });
  expect(charts[0]).toMatch(/시간당 순위.*28위.*29위.*취업자 1인당 순위.*23위.*25위/);
  expect(charts[1]).toMatch(/제조업.*100.*서비스업.*47.5/);
});

it('28일 기사 11건의 도표와 영상, 표지가 모두 존재한다', () => {
  expect(Object.keys(editions)).toHaveLength(11);
  for (const [id, entry] of Object.entries(editions)) {
    const blocks = parseLetterBlocks(entry.paragraphs);
    expect(entry.source.endsWith('/' + id)).toBe(true);
    expect(entry.illustrations).toHaveLength(2);
    for (const {index, file} of entry.illustrations) {
      expect(blocks.filter(b => b.type === 'p' && b.text === entry.paragraphs[index])).toHaveLength(1);
      expect(readFileSync('public/letters/20261228/' + file, 'utf8')).toContain('<svg');
    }
    const base = 'public/letters/20261228/' + entry.quiz.name;
    expect(readFileSync(base + '.mp4').toString('ascii', 4, 8)).toBe('ftyp');
    expect(readFileSync(base + '.jpg').readUInt16BE(0)).toBe(0xffd8);
  }
});

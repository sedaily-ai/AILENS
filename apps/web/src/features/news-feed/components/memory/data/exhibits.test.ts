import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { editionUrl } from '../lib/editionUrl';
import { expect, it } from 'vitest';
import { curations } from './curations';
import { exhibits } from './exhibits';

it('모든 주제의 발췌 영역이 유효하고 원문 ID가 발행일과 일치한다', () => {
  expect(new Set(exhibits.map(e => e.key))).toEqual(new Set(curations.map(c => c.id)));
  expect(new Set(exhibits.map(e => e.name)).size).toBe(exhibits.length);
  for (const { date, id, box: [x, y, w, h], kind } of exhibits) {
    expect(existsSync(resolve('public', '.' + editionUrl(date))), date).toBe(true);
    expect(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1).toBe(true);
    if (id) expect(id.split('.')[1].slice(0, 8)).toBe(date.replaceAll('-', ''));
    else expect(['광고', '구독료']).toContain(kind);
  }
});

import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parseLetterBlocks } from '@ailens/domain';
import { decemberLetter } from './dec25';
import editions from './dec25.json';

for (const [id, entry] of Object.entries(editions)) {
  it(`${id} 도해 3장과 펭귄 3컷은 본문에 한 번씩 연결된다`, () => {
    const blocks = parseLetterBlocks(entry.paragraphs);
    expect(entry.illustrations).toHaveLength(4);
    expect(new Set(entry.illustrations.map(item => item.index)).size).toBe(4);
    for (const { index, file } of entry.illustrations) {
      expect(existsSync('public/letters/20261225/' + file)).toBe(true);
      expect(blocks.filter(b => b.type === 'p' && b.text === entry.paragraphs[index])).toHaveLength(1);
    }
  });
}

it('검토한 판본에서만 본문을 교체하고 투표와 다른 탭을 보존한다', () => {
  const [id, entry] = Object.entries(editions)[0];
  const vote = ['◾ 투표: 의견', '① 가 ② 나 ③ 다'];
  const paragraphs = ['기존 본문', ...vote];
  const letter = {label:'레터', question:'', bullets:[], paragraphs};
  const audio = {label:'팟캐스트', question:'', bullets:[], transcript:'대본'};
  const post = {id:'story', headline:'제목', date:'2026-12-25', context:'', cover_image_url:null,
    is_cms:true as const, editor_id:'', source_url:`https://www.sedaily.com/article/${id}`, lenses:[letter, audio]};
  const saved = entry.digest;
  try {
    entry.digest = createHash('sha256').update(JSON.stringify([post.id, post.headline, paragraphs])).digest('hex');
    const result = decemberLetter(post);
    expect(result?.lenses[0].paragraphs).toEqual([...entry.paragraphs, ...vote]);
    expect(result?.lenses[1]).toBe(audio);
    expect(decemberLetter({...post, date:'2026-12-24'})?.lenses[0]).toBe(letter);
    expect(decemberLetter({...post, source_url:null})?.lenses[0]).toBe(letter);
    const corrected = {...post, lenses:[{...letter, paragraphs:['정정', ...vote]}]};
    expect(decemberLetter(corrected)).toBe(corrected);
  } finally {
    entry.digest = saved;
  }
});

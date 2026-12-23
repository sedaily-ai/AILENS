import { expect, it } from 'vitest';
import { birthStories } from './birthEdition';

const rows = [
  { title: '회사 소식', content: '구조조정 뒤 회사 사정이 달라졌습니다.' },
  { title: '거리의 소식', content: '주민들이 함께 모여 “우리 마을을 아껴요”라고 말했습니다.' },
  { title: '시장 소식', content: '올해 수치는 20%에서 25%로 늘어날 전망입니다.' },
];

it('고른 에디터의 시선에 따라 원문과 안내가 달라진다', () => {
  expect(birthStories(rows, 'haeun')[0].excerpt).toBe(rows[1].content);
  expect(birthStories(rows, 'mincheol')[0].comment).toContain('25%');
  expect(birthStories(rows, 'soyul')[0].comment).toContain('구조조정은');
});

it('광고와 사진 설명, 중복을 제외하고 최대 세 기사만 제시한다', () => {
  const extra = ['[광고]', '[사진] 행사장', '회사 소식', '또 다른 소식'].map(title => ({ title, content: '' }));
  expect(birthStories([...rows, ...extra], 'junseo').map(s => s.title)).toEqual(rows.map(s => s.title));
  expect(birthStories([], 'haeun')).toEqual([]);
});

it('부제보다 완결된 기사 문장을 우선한다', () => {
  expect(birthStories([{ title: '서울', content: '다시 만나는 서울의 거리\n서울의 거리에서 새로운 전시가 열렸습니다.' }], 'haeun')[0].excerpt)
    .toBe('서울의 거리에서 새로운 전시가 열렸습니다.');
});

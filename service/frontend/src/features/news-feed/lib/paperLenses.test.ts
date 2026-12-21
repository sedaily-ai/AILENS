import { describe, expect, it } from 'vitest';
import { takesOf } from './paperLenses';

const S = [
  '밸류업 본공시 91곳 중 58곳의 PBR이 1배 미만입니다.',
  '청년 일자리와 가족 돌봄 부담이 함께 커졌습니다.',
  '다음 달부터 수수료 면제를 시행하고 신청은 앱에서 받습니다.',
  '결론은 간단합니다.그래도 읽기 쉬워요.',
];

describe('takesOf', () => {
  it('시선 4개를 순서대로, 기사에 있는 문장에서만 고른다', () => {
    const takes = takesOf('제목', S);
    expect(takes.map((t) => t.id)).toEqual(['mincheol', 'haeun', 'junseo', 'soyul']);
    for (const t of takes) expect(S.some((s) => s.startsWith(t.text.replace(/…$/, '')))).toBe(true);
  });
  it('분석가는 수치 문장, 이야기꾼은 사람 문장, 실용주의자는 변화 문장, 공감러는 짧은 문장', () => {
    const [a, b, c, d] = takesOf('제목', S);
    expect(a.text).toContain('91곳');
    expect(a.marks).toContain('91곳');
    expect(b.text).toContain('청년');
    expect(c.text).toContain('수수료');
    expect(d.text.length).toBeLessThan(S[0].length);
  });
  it('문장이 모자라면 겹쳐 쓰고, 후보가 없으면 제목을 쓴다', () => {
    expect(takesOf('제목입니다 제목', ['한 문장만 있는 기사입니다.']).every((t) => t.text.includes('한 문장'))).toBe(true);
    expect(takesOf('제목입니다 제목', []).every((t) => t.text === '제목입니다 제목')).toBe(true);
  });
  it('긴 문장은 110자에서 줄인다', () => {
    const long = '가'.repeat(200);
    expect(takesOf('제목', [long])[0].text.length).toBeLessThanOrEqual(110);
  });
  it('지면에 이미 보이는 부제·제목과 같은 문장은 시선에서 뺀다', () => {
    const deck = '핵심 수치 94.78% 조사 결과가 나왔습니다';
    const takes = takesOf('제목입니다 제목', [deck, ...S], [deck]);
    expect(takes.every((t) => !t.text.includes('조사 결과가 나왔습니다'))).toBe(true);
  });
});

describe('dayTakesOf', () => {
  const items = [
    { key: 'a', headline: 'A', sentences: ['표본 1만 3,803명 중 94.78%가 반대했습니다.', '조사는 대학생을 대상으로 했습니다.'] },
    { key: 'b', headline: 'B', sentences: ['다음 달부터 수수료 면제를 시행합니다.', '청년 일자리와 가족 돌봄이 늘었습니다.'] },
  ];
  it('시선 4개를 순서대로, 가능하면 서로 다른 기사에서 고른다', async () => {
    const { dayTakesOf } = await import('./paperLenses');
    const t = dayTakesOf(items);
    expect(t.map((x) => x.id)).toEqual(['mincheol', 'haeun', 'junseo', 'soyul']);
    expect(t[0].key).toBe('a');
    expect(t[2].key).toBe('b');
    expect(new Set(t.map((x) => x.text)).size).toBe(4);
  });
  it('문장이 없으면 빈 배열', async () => {
    const { dayTakesOf } = await import('./paperLenses');
    expect(dayTakesOf([{ key: 'x', headline: 'x', sentences: [] }])).toEqual([]);
  });
});

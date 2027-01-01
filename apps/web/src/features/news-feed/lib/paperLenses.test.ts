import { describe, expect, it } from 'vitest';
import { dayTripletsOf, markPattern, takesOf } from './paperLenses';

const S = [
  '밸류업 본공시 91곳 중 58곳의 PBR이 1배 미만입니다.',
  '청년 일자리와 가족 돌봄 부담이 함께 커졌습니다.',
  '다음 달부터 수수료 면제를 시행하고 신청은 앱에서 받습니다.',
  '결론은 간단합니다.그래도 읽기 쉬워요.',
];

it('markPattern: 낱말 뒷부분만 칠하지 않고 낱말 전체를 고른다', () => {
  expect('30일 이내에 이의신청하거나'.match(markPattern(['신청']))).toEqual(['이의신청']);
  expect('전월세 가격이 5% 이상'.match(markPattern(['월세', '5%']))).toEqual(['전월세', '5%']);
});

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

describe('dayListOf (취향 분류)', () => {
  const items = [
    { key: 'a', headline: 'A', sentences: ['표본 1만 3,803명 중 94.78%가 반대했습니다.', '내년 성장률은 2%대로 전망됩니다.'] },
    { key: 'b', headline: 'B', sentences: ['다음 달부터 수수료 면제를 시행합니다.', '“우리는 더 이상 버틸 수 없다”고 한 자영업자는 말했습니다.'] },
    { key: 'c', headline: 'C', sentences: ['출근길 교통 요금이 내려 월급 부담이 줄었습니다.'] },
  ];
  it('목록은 점수순이고 서로 다른 기사를 먼저 채운다', async () => {
    const { dayListOf } = await import('./paperLenses');
    const l = dayListOf(items, 'mincheol', 5);
    expect(l.length).toBeGreaterThan(0);
    expect(l[0].key).toBe('a');
  });
});

describe('dayTripletsOf (에디터 톡의 문장)', () => {
  const item = (key: string, headline: string, ...sentences: string[]) => ({ key, headline, sentences });
  const items = [
    item('a', '한국거래소 시스템 고도화', '한국거래소가 시장 감시 시스템에 401억 원을 투입합니다. 양사는 이들과 협의를 이어 갈 예정입니다.'),
    item('b', '천보 전환사채 차환', '천보 주민과 노동자들은 회사의 결정에 우려를 밝혔습니다.', '천보의 4분기 매출은 539억 원으로 추정됩니다.'),
    item('c', '연금보험 자금 몰려', '연금보험의 세금 면제 한도가 내년부터 확대됩니다.', '조 회장은 연금보험 판매를 늘리겠다고 말했습니다.'),
    item('d', '전월세 전망 조사', '전월세 가격이 오르면 가계의 생활 부담도 커집니다.', '이 수치는 지난해보다 두 배 가까이 높아졌습니다.'),
  ];
  it('대표 문장은 서로 다른 기사에서, 카드 세 줄 안에 들어오는 것만 고른다', () => {
    const leads = Object.values(dayTripletsOf(items)).map((list) => list[0]);
    expect(new Set(leads.map((t) => t.key)).size).toBe(4);
    expect(leads.every((t) => t.text.length <= 46)).toBe(true);
  });
  it('누구인지 알 수 없는 문장은 고르지 않고, 기사에 있는 문장만 쓴다', () => {
    const lines = Object.values(dayTripletsOf(items)).flat().map((t) => t.text);
    expect(lines.join()).not.toMatch(/이들|양사|조 회장|이 수치/);
    const source = items.flatMap((i) => i.sentences).join(' ');
    expect(lines.every((l) => source.includes(l))).toBe(true);
    expect(new Set(lines).size).toBe(lines.length);
  });
});

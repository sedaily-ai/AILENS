import { describe, expect, it } from 'vitest';
import { dayTripletsOf } from './paperLenses';

describe('dayTripletsOf 3줄 요약', () => {
  it('접속부사·"측도"로 시작하는 중간 문장을 빼고 문장 끝까지 보여 준다', () => {
    const items = [
      { key: 'a', headline: 'D램', sentences: ['앞서 3월에는 글로벌 자동차 기업과 1조 149억 원 규모의 계약을 맺었다.', 'D램 평균판매가격은 내년 2.36달러로 떨어질 전망이다.'] },
      { key: 'b', headline: '모녀', sentences: ['모녀 측도 이달 10일 환매조건부로 매각했던 0.46% 지분을 되샀다.', '현대차는 내년 17개 차종에 원격 진단을 확대한다.'] },
    ];
    const all = Object.values(dayTripletsOf(items, 3)).flat().map((t) => t.text);
    expect(all.some((t) => t.startsWith('앞서') || t.startsWith('모녀 측도'))).toBe(false);
    expect(all.every((t) => !t.endsWith('…'))).toBe(true);
    expect(all).toContain('D램 평균판매가격은 내년 2.36달러로 떨어질 전망이다');
  });
});

describe('홈 에디터 추천', () => {
  it('기사 한 건만 있어도 문단을 나눠 네 명에게 서로 다른 원문을 배분한다', () => {
    const sentences = [
      '내년 성장률은 올해보다 2.3% 높아질 전망입니다.',
      '지역 주민들은 이웃 공동체에 대한 이야기를 전했습니다.',
      '정부는 새 법안을 마련해 지원을 확대했습니다.',
      '버스 교통 요금은 지난해와 같은 수준입니다.',
    ];
    const trip = dayTripletsOf([{ key: 'a', headline: '지역 소식', sentences: [sentences.join(' ')] }]);
    const leads = Object.values(trip).map(([lead]) => lead);
    expect(leads.map((lead) => lead.text)).toEqual(sentences.map((s) => s.slice(0, -1)));
    expect(leads.every((lead) => lead.key === 'a')).toBe(true);
    expect(trip.mincheol[0].marks).toContain('2.3%');
  });

  it('분류 낱말이 없는 날에도 지면 제목을 쓰고, 중복이나 빈 칸용 문구를 만들지 않는다', () => {
    const headlines = ['봄에 만나는 전시회', '예술의 전당에서 열린 음악회', '미술관의 오후', '새로 나온 책'];
    const items = [...headlines, headlines[0]].map((headline, i) => ({ key: String(i), headline, sentences: [] }));
    const picks = Object.values(dayTripletsOf(items)).flat();
    expect(picks.map((p) => p.text).sort()).toEqual([...headlines].sort());
    expect(picks.every((p) => items[Number(p.key)].headline === p.text)).toBe(true);
    expect(Object.values(dayTripletsOf(items.slice(0, 1))).flat()).toHaveLength(1);
    expect(Object.values(dayTripletsOf([])).flat()).toEqual([]);
  });
});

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
  it('기사가 모자라면 같은 기사로 카드를 채우지 않고, 문장이 없으면 비운다', () => {
    const trip = dayTripletsOf([{ key: 'a', headline: '지역 소식', sentences: ['지역 주민들은 버스 요금에 관한 의견을 전했습니다. 지역 버스 요금은 지난해와 같은 수준입니다.'] }]);
    expect(Object.values(trip).filter((list) => list.length)).toHaveLength(1);
    expect(Object.values(dayTripletsOf([{ key: 'a', headline: '새로 나온 책', sentences: [] }])).flat()).toEqual([]);
  });
});

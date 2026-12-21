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

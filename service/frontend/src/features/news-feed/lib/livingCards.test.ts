import { describe, expect, it } from 'vitest';
import { LIVING_CARDS, reading } from './livingCards';

describe('홈 생활경제', () => {
  const yen = { observed:'2026-12-24', value:'826.79', context:'최근 1년', position:7 };
  it('개인 금액과 기사 번호 없이 상세로 연결한다', () => {
    expect(LIVING_CARDS.map(c=>c.href)).toEqual([
      'https://my.sedaily.ai/?topic=fx&card=fx-jpy&from=ailens',
      'https://my.sedaily.ai/yellowtail',
    ]);
  });
  it('실패한 항목만 비우고 새 키에도 같은 형식을 쓴다', () => {
    expect(reading(null,'yen')).toBeNull();
    expect(reading({yen},'yellowtail')).toBeNull();
    expect(reading({newCard:yen},'newCard')).toMatchObject(yen);
  });
  it('관측일 오류와 유효하지 않은 값은 표시하지 않는다', () => {
    for (const invalid of [{observed:'2026-02-30'}, {through:'2026-12-23'}, {position:101}, {value:'NaN'}, {value:0}])
      expect(reading({yen:{...yen,...invalid}},'yen')).toBeNull();
  });
  it('미관측일에 가격을 만들지 않는다', () => {
    const fish = { observed:null, value:null, through:'2026-12-27',context:'미관측' };
    expect(reading({fish},'fish')).toEqual(fish);
  });
});

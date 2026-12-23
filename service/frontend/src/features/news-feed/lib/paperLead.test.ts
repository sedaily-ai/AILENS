import { describe, expect, it } from 'vitest';
import { splitPaperLead } from './paperLenses';

describe('홈 톱기사 첫 문장', () => {
  const lead = '지수는 전 거래일보다 2.21% 하락했습니다.';
  const next = '반도체 업종의 낙폭이 컸습니다.';
  it('소수점을 유지하고 나머지 문장과 문단을 순서대로 남긴다', () => {
    expect(splitPaperLead([lead + ' ' + next, '다음 문단'])).toEqual({ lead, body: [next, '다음 문단'] });
    expect(splitPaperLead([lead, next])).toEqual({ lead, body: [next] });
  });
  it('본문이 없거나 한 문장뿐이면 기존 부제를 유지한다', () => {
    expect(splitPaperLead([])).toBeNull();
    expect(splitPaperLead([lead])).toBeNull();
  });
  it('불완전한 문장이나 앞 문맥이 필요한 문장을 분리하지 않는다', () => {
    expect(splitPaperLead(['지수는 전 거래일보다 2.21% 하락했', next])).toBeNull();
    expect(splitPaperLead(['한편 ' + lead, next])).toBeNull();
  });
});

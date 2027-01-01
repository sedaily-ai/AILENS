import { describe, expect, it } from 'vitest';
import { EDITOR_FIT, isHollow } from './editorRules';
import { dayTripletsOf } from './paperLenses';

const fits = (id: keyof typeof EDITOR_FIT, s: string) => EDITOR_FIT[id](s).score > 0;

describe('에디터마다 자기소개에 맞는 문장', () => {
  it('민철은 무엇의 숫자인지 알 수 있는 문장만 고른다', () => {
    expect(fits('mincheol', '천보의 4분기 매출은 539억 원으로 추정됩니다')).toBe(true);
    expect(fits('mincheol', '지난해보다 24% 늘었습니다')).toBe(false);
    expect(fits('mincheol', '반도체의 투자 매력에는 전문가들의 생각이 같았습니다')).toBe(false);
  });
  it('하은은 이름이 있는 사람의 말이나 사정만 고른다', () => {
    expect(fits('haeun', '김효진 신영증권 연구원은 수급 과열을 간과했다고 자평했습니다')).toBe(true);
    expect(fits('haeun', '천보 주민들은 공장 이전에 우려를 나타냈습니다')).toBe(true);
    expect(fits('haeun', '삼성전자는 신제품을 내놓겠다고 밝혔습니다')).toBe(false);
    expect(fits('haeun', '북미 배터리 시장은 부담이 커졌다고 설명했습니다')).toBe(false);
  });
  it('준서는 바뀌는 제도와 앞날의 날짜를 고르고, 지나간 날짜는 고르지 않는다', () => {
    expect(fits('junseo', '식대 비과세 한도 확대는 내년 지급분부터 적용될 예정입니다')).toBe(true);
    expect(fits('junseo', '공정거래위원회가 두 회사의 기업결합을 불허했습니다')).toBe(true);
    expect(fits('junseo', '최 위원은 지난해 10월부터 금융위 상임위원을 지냈습니다')).toBe(false);
  });
  it('소율은 집값·물가·월급 같은 생활 문장을 고른다', () => {
    expect(fits('soyul', '응답자 42.5%는 전월세 가격이 5% 이상 오를 것으로 내다봤습니다')).toBe(true);
    expect(fits('soyul', '글로벌 스마트폰 업체의 D램 조달이 늘었습니다')).toBe(false);
    expect(fits('soyul', '생산자물가지수가 3개월 연속 상승했습니다')).toBe(false);
  });
  it('알맹이 없는 문장을 가려낸다', () => {
    expect(['이정현 후보자에 대한 인사청문회 일정은 공개되지 않았습니다', '해커의 신원은 아직 밝혀지지 않았습니다', '실제 출시가가 얼마나 달라지는지가 다음 확인 지점입니다'].every(isHollow)).toBe(true);
    expect(isHollow('응답자 42.5%는 전월세 가격이 5% 이상 오를 것으로 내다봤습니다')).toBe(false);
  });
});

describe('기사 나누기', () => {
  const item = (key: string, headline: string, sentence: string, past = false) => ({ key, headline, sentences: [sentence], past });
  it('네 에디터는 서로 다른 기사를 쓰고, 맞는 문장이 없으면 비워 둔다', () => {
    const out = dayTripletsOf([
      item('a', '천보 실적', '천보의 4분기 매출은 539억 원으로 추정됩니다.'),
      item('b', '전월세 전망 조사', '전월세 가격은 내년에도 5% 넘게 오를 전망입니다.'),
    ]);
    const owners = Object.values(out).map((list) => new Set(list.map((t) => t.key)));
    expect(owners.flatMap((s) => [...s]).length).toBe(new Set(owners.flatMap((s) => [...s])).size);
    expect(out.soyul[0].key).toBe('b');
    expect(out.haeun).toEqual([]);
  });
  it('지난 기사는 오늘 기사에 맞는 문장이 없을 때만 쓴다', () => {
    const past = item('old', '전월세와 물가', '월급보다 전월세와 물가가 더 빨리 올랐습니다.', true);
    expect(dayTripletsOf([past, item('new', '갤럭시 가격', "'갤럭시 A' 시리즈의 가격 인상도 피하기 어렵습니다.")]).soyul[0].key).toBe('new');
    expect(dayTripletsOf([past]).soyul[0].key).toBe('old');
  });
});

import { describe, expect, it } from 'vitest';
import { hintQuestion, nearestWeekdays, summarize } from './dayArticles';

describe('summarize', () => {
  it('짧으면 그대로, 공백은 정리한다', () => {
    expect(summarize('  두바이  쇼크로\n증시가 하락했다.  ', 100)).toBe('두바이 쇼크로 증시가 하락했다.');
  });
  it('길면 문장 끝에서 끊고, 끊을 곳이 없으면 말줄임표', () => {
    const text = '코스피가 2.6% 하락 마감했다. 외국인이 순매도에 나섰고 환율은 상승했다. 시장은 추가 하락을 우려했다.';
    expect(summarize(text, 40)).toBe('코스피가 2.6% 하락 마감했다.');
    expect(summarize('가'.repeat(100), 20)).toBe(`${'가'.repeat(20)}…`);
  });
});

describe('hintQuestion', () => {
  it('실제 기사 제목을 넣어 나를 묻는 한 줄 질문을 만든다', () => {
    expect(hintQuestion('두바이 쇼크, 코스피 2.6% 하락 마감')).toBe('그날 1면에는 “두바이 쇼크, 코스피 2.6% 하락 마감” 소식이 있었어요. 그때 나는 어디서 무엇을 하고 있었나요?');
  });
  it('긴 제목은 줄이고, 공백은 정리한다', () => {
    const question = hintQuestion(`  ${'가나다라마바사'.repeat(8)}  `);
    expect(question).toContain('…”');
    expect(question).not.toContain('  ');
  });
});

describe('nearestWeekdays', () => {
  it('토요일이면 전 금요일과 다음 월요일', () => {
    expect(nearestWeekdays('2009-11-28', '2026-12-17')).toEqual(['2009-11-27', '2009-11-30']);
  });
  it('수요일이면 화요일과 목요일', () => {
    expect(nearestWeekdays('2009-11-25', '2026-12-17')).toEqual(['2009-11-24', '2009-11-26']);
  });
  it('오늘 이후는 제안하지 않는다', () => {
    expect(nearestWeekdays('2026-12-17', '2026-12-17')).toEqual(['2026-12-16']);
  });
});

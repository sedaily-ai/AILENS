import { expect, it } from 'vitest';
import { metricIn, nextPaths } from './storyDesign';
import type { ReadingItem } from './readingQueue';

it('수식어와 소수 자릿수를 보존하고 원래 문장을 재구성한다', () => {
  const text = '설비 용량은 약 2.52GW입니다.';
  const metric = metricIn(text);
  expect(metric?.value).toBe('약 2.52GW');
  expect(metric && metric.before+metric.value+metric.after).toBe(text);
});

it.each(['매출은 4~5% 늘었다.', '수익률은 -3.2%입니다.', '판매액은 3억 원에서 5억 원으로 늘었다.', '금리가 0.3%포인트 올랐다.', '“약 50%”라고 했다.', '지분율은 25%, 목표는 40%다.'])('별도 숫자 강조 생략 %s', text=>{
  expect(metricIn(text)).toBeUndefined();
});

function card(id:string,category:string,label=category):ReadingItem {
  return {id,title:id,category,label,href:'/'+id,date:'12.22',photo:null};
}
it('관련 글이 적어도 무관한 기사로 채우지 않는다',()=>{
  const paths = nextPaths([card('1','사회','드론')]);
  expect(paths).toHaveLength(1);
  expect(paths[0].reason).toBe('드론 더 읽기');
  expect(nextPaths([])).toEqual([]);
});

import { expect, it } from 'vitest';
import { canSave, report, parseTrip, type Plan } from './trip';
import { forecast } from './forecast';

const plan: Plan = { city: 'osaka', start: '2027-01-03', end: '2027-01-05', budget: '60000', exchanged: '20000', spent: '5000' };
const quote = { date: '2027-01-02', now: 850 };
const saved = { date: '2027-01-01', now: 840 };

it('부분 환전과 지출을 이중 차감하지 않고 같은 잔여액의 환율 차이를 계산한다', () => {
  expect(report(plan,'2027-01-04',quote,saved)).toMatchObject({ days:2, remaining:55000, daily:27500, needed:40000, cost:340000, diff:4000 });
  expect(report(plan,'2027-01-02',quote,null)?.days).toBe(3);
  expect(report(plan,'2027-01-06',quote,null)?.daily).toBe(0);
});
it('서울은 원화 예산으로 필요한 엔화를 역산한다', () => {
  expect(report({ ...plan, city:'seoul' },'2027-01-03',quote,saved)?.cost).toBe(4706);
});
it('과거 환율은 계산에서 제외하며 잘못된 입력을 거부한다', () => {
  expect(report(plan,'2027-01-10',quote,null)?.cost).toBeNull();
  for (const patch of [{start:'2027-02-30'}, {end:'2026-12-20'}, {spent:'20001'}, {budget:'1e5'}]) {
    expect(report({ ...plan,...patch },'2027-01-03',quote,saved)).toBeNull();
  }
});
it('선택한 지역의 유효한 시간대만 남기고 0%와 누락을 구분한다', () => {
  const data = [{ reportDatetime:'2027-01-02T11:00:00+09:00', timeSeries:[{
    timeDefines:['06','12','18'].map(h => '2027-01-02T'+h+':00:00+09:00'),
    areas:[{ area:{ code:'130010' }, pops:['10','0',''] }],
  }] }];
  const now = Date.parse('2027-01-02T14:00:00+09:00');
  expect(forecast(data,'130010',now)?.slots.map(slot => slot.pop)).toEqual([0]);
  expect(forecast(data,'270000',now)).toBeNull();
  expect(forecast(data,'130010',now+86400000)).toBeNull();
});

it('도쿄 3박 4일 일정은 월을 넘어도 예산 없이 저장하고 환산은 보류한다', () => {
  const dates = { start: '2027-01-30', end: '2027-02-02' };
  const empty: Plan = { city: 'tokyo', ...dates, exchanged: '', spent: '', budget: '', companion: 'friends' };
  expect(canSave(empty)).toBe(true);
  expect(report(empty, '2027-01-01', quote, saved)).toBeNull();
  expect(canSave({ ...empty, spent: '900' })).toBe(false);
  expect(canSave({ ...empty, end: '2027-02-29' })).toBe(false);
});

it('날짜 미정인 여행을 복원하되 비용을 계산하지 않고 잘못된 관심사와 동행자를 제외한다', () => {
  const draft: Plan = { ...plan, start: '', end: '', companion: 'friends', likes: ['쇼핑'] };
  const parse = (patch: Record<string, unknown>) => parseTrip(JSON.stringify({plan:{...draft,...patch}}));
  expect(parse({})?.plan).toEqual(draft);
  expect(report(draft, '2027-01-01', quote, saved)).toBeNull();
  expect(parse({end:'2027-01-04'})).toBeNull();
  expect(parse({likes:['unknown']})).toBeNull();
  expect(parse({companion:'__proto__'})).toBeNull();
  expect(parseTrip('{')).toBeNull();
  expect(parseTrip(JSON.stringify({plan}))?.plan).toEqual(plan);
});

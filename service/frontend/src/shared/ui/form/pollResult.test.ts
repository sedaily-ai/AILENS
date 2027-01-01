import { expect, it } from 'vitest';
import { pollResult } from './pollResult';

it('다섯 명보다 적으면 숫자 없이 인사만 한다', () => {
  const thanks = { show: null, note: '의견 고맙습니다. 결과는 곧 공개할게요.' };
  expect(pollResult(null)).toEqual(thanks);
  expect(pollResult({ o1: 1, o2: 3 })).toEqual(thanks);
});
it('5명부터 29명까지는 사람 수로, 30명부터는 퍼센트와 참여 인원으로 보인다', () => {
  expect(pollResult({ o1: 3, o2: 2 })).toEqual({ show: 'people', note: '' });
  expect(pollResult({ o1: 20, o2: 9 }).show).toBe('people');
  expect(pollResult({ o1: 20, o2: 10 })).toEqual({ show: 'percent', note: '30명 참여' });
});

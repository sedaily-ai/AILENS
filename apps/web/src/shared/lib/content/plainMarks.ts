import { stripMarks } from '@ailens/domain';

/** 값 안의 모든 글에서 강조 기호(==…== · **…**)만 뗀다. 굵은 글씨를 쓸 수 없는 목록·검색·구조화 데이터용이며 주소는 건드리지 않는다. */
export function plainMarks<T>(value: T): T {
  if (typeof value === 'string') return (/^https?:/.test(value) ? value : stripMarks(value)) as T;
  if (Array.isArray(value)) return value.map(plainMarks) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plainMarks(v)])) as T;
  return value;
}

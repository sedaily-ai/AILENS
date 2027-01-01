import { EVENTS } from '@/shared/data/timelineEvents';
import snapshot from './birthdaySnapshot.json';

/** calculate()에 넘기는 번들 자료 — 결과 페이지와 영수증 수첩이 같이 쓴다. */
export const BIRTHDAY_DATA = { ...snapshot, events: EVENTS };

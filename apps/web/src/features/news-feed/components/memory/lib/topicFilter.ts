import type { Curation } from '../data/curations';
import type { CurationProfile } from './curationProfile';

/** 주제를 거르는 조건이 하나라도 있는지. 검색 연도는 순서만 바꾼다. */
export const hasTopicFilter = (profile: CurationProfile | null) => !!profile && (profile.interests.length > 0 || !!profile.home || !!profile.team);

/** 관심사·고향·구단 가운데 하나라도 맞는 주제인지. */
export function matchesProfile(item: Curation, { interests, home, team }: CurationProfile) {
  if (home && item.region === home) return true;
  if (item.team) return item.team === team || !team && interests.includes(item.interest);
  // 다른 지역 이야기는 '서울 풍경'이 아니라 고향으로 고른다.
  if (item.region && item.region !== 'seoul') return false;
  return interests.includes(item.interest);
}

/** 검색 연도와 가장 가까운 지면의 햇수 차이. 연도를 고르지 않았으면 모두 같다. */
export const yearGap = (item: Curation, year: number | null | undefined) =>
  year ? Math.min(...item.days.map(day => Math.abs(Number(day.slice(0, 4)) - year))) : 0;

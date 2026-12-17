import { parseDate } from '../../birthday/lib/birthdayModel';

// 서울경제 타임머신: 나만의 1면 × 추억 영수증 — 입력 초안과 내 서랍(저장한 기록)의 모양과 규칙.
// 스펙: PR #333 docs/timemachine-receipt/SPEC.md. 지금은 프론트만이라 모두 이 브라우저에 둔다(서버·계정과 묶지 않는다).

export type Visibility = 'private' | 'public';

/** 사진 한 장의 두 가지 변환(photoConvert) + 서랍에 오래 두는 작은 신문용 사본. */
export interface MemoryPhoto {
  /** 신문용 세피아 하프톤(1면 대표 사진). */
  news: string;
  /** 영수증용 1-bit 도트. */
  receipt: string;
  /** 서랍에 저장할 때 쓰는 작은 신문용 사본. */
  thumb: string;
  ratio: number;
}

export interface MemoryDraft {
  original?: true;
  date: string;
  headline: string;
  story: string;
  visibility: Visibility;
  photo: MemoryPhoto | null;
  /** 만든 시각(ISO) — 추억 번호(serial)에 쓴다. */
  createdAt: string;
}

/** 내 서랍에 저장한 기록. 큰 사진은 두지 않고 작은 사본만 둔다(저장소 용량). */
export interface DrawerItem {
  original?: true;
  id: string;
  serial: string;
  date: string;
  headline: string;
  story: string;
  visibility: Visibility;
  photo: Pick<MemoryPhoto, 'thumb' | 'receipt' | 'ratio'> | null;
  savedAt: string;
}

export const DEFAULT_HEADLINE = '그날의 기억, 오늘의 1면';
export const HEADLINE_MAX = 40;
export const STORY_MAX = 300;

/** 비워 두면 기본 헤드라인 — 스펙 3.1. */
export const headlineOf = (headline: string) => headline.trim().slice(0, HEADLINE_MAX) || DEFAULT_HEADLINE;

/**
 * 추억 번호 — 추억의 날짜 + 만든 시각(KST) `YYYYMMDD-HHMMSS`. 카드번호·승인번호처럼 보이는 값은 쓰지 않는다(스펙 2.2).
 */
export function serialOf(date: string, createdAt: string) {
  const time = Date.parse(createdAt);
  const kst = new Date((Number.isNaN(time) ? 0 : time) + 9 * 3_600_000).toISOString();
  return `${date.replaceAll('-', '')}-${kst.slice(11, 19).replaceAll(':', '')}`;
}

const HANDLE_WORDS = ['따뜻한', '조용한', '느린', '반짝이는', '오래된', '작은', '맑은', '포근한', '서툰', '다정한'];
const HANDLE_NOUNS = ['커피', '필름', '우체통', '여름밤', '골목', '라디오', '노을', '바람', '엽서', '기차'];
/**
 * 공개 기록에 보이는 익명 닉네임 — 추억 번호에서 정해져 같은 기록은 늘 같은 이름이다. 실명·계정명·연락처는 쓰지 않는다(스펙 4.3).
 * 서버가 생기면 서버가 발급하는 값으로 바꾼다.
 */
export function anonymousHandle(serial: string) {
  let hash = 0;
  for (const char of serial) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return `${HANDLE_WORDS[hash % HANDLE_WORDS.length]}${HANDLE_NOUNS[Math.floor(hash / HANDLE_WORDS.length) % HANDLE_NOUNS.length]}`;
}

// ── 수집가 레벨(스펙 5) — 내 서랍에 저장한 기록 수 기준. 수치는 제안이라 한 곳에서만 정한다. ──────────────────────
export const LEVEL_STEPS = [1, 5, 10] as const;
/** 저장한 장수의 레벨. 0장이면 0(아직 인장 없음). */
export function levelOf(count: number): 0 | 1 | 2 | 3 {
  return count >= LEVEL_STEPS[2] ? 3 : count >= LEVEL_STEPS[1] ? 2 : count >= LEVEL_STEPS[0] ? 1 : 0;
}
/** 한 장을 더 저장해 레벨이 오르면 새 레벨, 아니면 null(첫 저장의 Lv.1도 '오름'이다). */
export function levelUpAt(count: number): 1 | 2 | 3 | null {
  const before = levelOf(count), after = levelOf(count + 1);
  return after > before ? (after as 1 | 2 | 3) : null;
}
/** 다음 레벨까지 남은 장수. 최고 레벨이면 null. */
export function untilNextLevel(count: number) {
  const level = levelOf(count);
  if (level === 3) return null;
  return LEVEL_STEPS[level] - count;
}

// ── 서랍 저장소 검증 ───────────────────────────────────────────────────────────────
export const DRAWER_LIMIT = 60;
const isString = (value: unknown): value is string => typeof value === 'string';

export function parseDrawer(raw: string | null): DrawerItem[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    const items: DrawerItem[] = [];
    for (const entry of value) {
      if (!entry || typeof entry !== 'object') continue;
      const item = entry as Record<string, unknown>;
      if (!isString(item.id) || seen.has(item.id) || !isString(item.serial) || !isString(item.date) || !parseDate(item.date)) continue;
      if (!isString(item.headline) || !isString(item.story) || !isString(item.savedAt)) continue;
      if (item.visibility !== 'private' && item.visibility !== 'public') continue;
      const photo = item.photo as Record<string, unknown> | null | undefined;
      const validPhoto = photo && isString(photo.thumb) && isString(photo.receipt) && typeof photo.ratio === 'number' && photo.ratio > 0
        ? { thumb: photo.thumb, receipt: photo.receipt, ratio: photo.ratio } : null;
      seen.add(item.id);
      items.push({ ...(item.original === true ? { original: true as const } : {}), id: item.id, serial: item.serial, date: item.date, headline: item.headline.slice(0, HEADLINE_MAX), story: item.story.slice(0, STORY_MAX), visibility: item.visibility, photo: validPhoto, savedAt: item.savedAt });
    }
    return items.slice(0, DRAWER_LIMIT);
  } catch {
    return [];
  }
}

/** 초안을 서랍에 넣을 기록으로 — 같은 추억 번호가 이미 있으면 그대로 둔다(같은 결과를 두 번 저장하지 않는다). */
export function saveToDrawer(items: readonly DrawerItem[], draft: MemoryDraft, savedAt: string): { items: DrawerItem[]; added: DrawerItem | null } {
  const serial = serialOf(draft.date, draft.createdAt);
  if (items.some(item => item.serial === serial) || items.length >= DRAWER_LIMIT) return { items: [...items], added: null };
  const added: DrawerItem = {
    ...(draft.original ? {original:true as const}:{}), id: serial, serial, date: draft.date, headline: headlineOf(draft.headline), story: draft.story.trim().slice(0, STORY_MAX), visibility: draft.visibility,
    photo: draft.photo ? { thumb: draft.photo.thumb, receipt: draft.photo.receipt, ratio: draft.photo.ratio } : null, savedAt,
  };
  return { items: [added, ...items], added };
}

/** 초안 검증 — 날짜가 맞고 형식이 같으면 되살린다(새로고침해도 결과 화면이 남게). */
export function parseDraft(raw: string | null): MemoryDraft | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    if (!isString(value.date) || !parseDate(value.date) || !isString(value.createdAt)) return null;
    if (value.visibility !== 'private' && value.visibility !== 'public') return null;
    const photo = value.photo as Record<string, unknown> | null | undefined;
    const validPhoto = photo && isString(photo.news) && isString(photo.receipt) && isString(photo.thumb) && typeof photo.ratio === 'number' && photo.ratio > 0
      ? { news: photo.news, receipt: photo.receipt, thumb: photo.thumb, ratio: photo.ratio } : null;
    return { ...(value.original === true ? {original:true as const}:{}), date: value.date, headline: isString(value.headline) ? value.headline.slice(0, HEADLINE_MAX) : '', story: isString(value.story) ? value.story.slice(0, STORY_MAX) : '', visibility: value.visibility, photo: validPhoto, createdAt: value.createdAt };
  } catch {
    return null;
  }
}

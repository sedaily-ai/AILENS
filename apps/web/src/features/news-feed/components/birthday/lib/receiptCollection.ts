import { parseDate } from './birthdayModel';

/** 수첩에 모은 영수증 한 장. 숫자는 저장하지 않고 날짜만 둔다 — 영수증 내용은 번들 자료로 다시 계산한다. */
export interface CollectedReceipt { date: string; issuedAt: string; no: number; /** 발급할 때 받아 온 그날 서울경제 제목. 못 받았으면 없음. */ headline?: string }

// 영수증 수첩은 이 브라우저의 localStorage에만 둔다. 서버로 보내지 않고, 계정과도 묶지 않는다(생일이 들어갈 수 있는 값이라서).
// 생일 입력값(sessionStorage, 탭을 닫으면 지워짐)과 달리 수첩은 다시 와서 이어 모으는 것이 목적이라 남는다.
export const COLLECTION_KEY = 'lens-receipt-collection';
export const COLLECTION_LIMIT = 500;
const HEADLINE_MAX = 120;

/** 도장 칸의 첫 칸은 1950년대와 그 이전 전체. 그 뒤로 10년 단위. */
export const FIRST_DECADE = 1950;

/** 저장된 값을 검증해 되살린다. 형식이 다른 항목은 버리고, 같은 날짜는 먼저 모은 한 장만 남긴다. */
export function parseCollection(raw: string | null): CollectedReceipt[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    const list: CollectedReceipt[] = [];
    for (const item of value) {
      if (!item || typeof item !== 'object') continue;
      const { date, issuedAt, no, headline } = item as Record<string, unknown>;
      if (typeof date !== 'string' || !parseDate(date) || seen.has(date)) continue;
      if (typeof issuedAt !== 'string' || typeof no !== 'number' || !Number.isInteger(no) || no < 1) continue;
      seen.add(date);
      list.push({ date, issuedAt, no, ...(typeof headline === 'string' && headline.trim() ? { headline: headline.trim().slice(0, HEADLINE_MAX) } : {}) });
    }
    return list.slice(0, COLLECTION_LIMIT);
  } catch {
    return [];
  }
}

/** 새로 한 장 모은다. 이미 있는 날짜면 그대로 두고 added=false. 번호는 지금까지 가장 큰 번호 다음이라 한 장을 빼도 다른 번호가 바뀌지 않는다. */
export function addReceipt(list: CollectedReceipt[], date: string, issuedAt: string, headline?: string | null): { list: CollectedReceipt[]; added: CollectedReceipt | null } {
  if (list.some(receipt => receipt.date === date)) return { list, added: null };
  if (list.length >= COLLECTION_LIMIT) return { list, added: null };
  const added: CollectedReceipt = { date, issuedAt, no: list.reduce((max, receipt) => Math.max(max, receipt.no), 0) + 1, ...(headline?.trim() ? { headline: headline.trim().slice(0, HEADLINE_MAX) } : {}) };
  return { list: [...list, added], added };
}

export const removeReceipt = (list: CollectedReceipt[], date: string) => list.filter(receipt => receipt.date !== date);

/** 도장 칸의 연대 — 1950년대 이전은 모두 1950. */
export function decadeOf(date: string) {
  const year = Number(date.slice(0, 4));
  return Math.max(FIRST_DECADE, year - (year % 10));
}

/** 한 연대에 이만큼 모으면 도장이 완성된다. */
export const STAMP_COMPLETE = 3;

export interface Stamp { decade: number; label: string; count: number; done: boolean }

/** 도장판 — 1950년대(이전 포함)부터 오늘이 속한 연대까지 한 칸씩. 칸마다 모은 영수증 수. */
export function stampBoard(list: readonly CollectedReceipt[], today: string): Stamp[] {
  const last = decadeOf(today);
  const counts = new Map<number, number>();
  for (const receipt of list) {
    const decade = decadeOf(receipt.date);
    counts.set(decade, (counts.get(decade) ?? 0) + 1);
  }
  const board: Stamp[] = [];
  for (let decade = FIRST_DECADE; decade <= last; decade += 10) {
    const count = counts.get(decade) ?? 0;
    board.push({ decade, label: decade === FIRST_DECADE ? '~1950s' : `${decade}s`, count, done: count >= STAMP_COMPLETE });
  }
  return board;
}

/** 모은 영수증을 최근에 모은 순으로. */
export const newestFirst = (list: readonly CollectedReceipt[]) => [...list].sort((a, b) => b.no - a.no);

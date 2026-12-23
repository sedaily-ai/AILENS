// 온보딩(features/onboarding) 선택값 로컬 저장. 비회원 상태(STEP 1~5)에서도 취향이 사라지지 않게 한다.
// 공용 useLocalStorage 훅이 없어 NewsletterEmailField, SmartSearchOverlay 등과 같은 관행(ad-hoc 처리)을 따른다.
// 저장된 관심분야를 features/news-feed(LensPreviewSection의 기본 탭)에서도 읽어야 하는데 feature 간 직접 import는 금지(CLAUDE.md)이므로 shared/lib에 둔다.
// React도 온보딩 도메인 로직도 없는 순수 localStorage 유틸이다.

const HOST_KEY = 'onboarding-host';
export const readHost = () => safeGet(HOST_KEY);
export const saveHost = (id: string | null) => safeSet(HOST_KEY, id ?? '');

const FORMAT_KEY = 'onboarding-format';
const COMPLETED_KEY = 'onboarding-completed';

function safeSet(key: string, value: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // 프라이빗 모드 등 저장 실패는 조용히 무시 — 온보딩 진행 자체를 막지 않는다.
  }
}

export function saveFormat(index: number) {
  safeSet(FORMAT_KEY, String(index));
}

export function markOnboardingCompleted() {
  safeSet(COMPLETED_KEY, '1');
}

// 2026-12-16 — 홈 개인화용으로 장면·유형까지 저장하고 읽는다(이전엔 형식 번호를 저장만 하고 아무 데서도 읽지 않았다).
// 값 검증(장면 id 목록 등)은 도메인을 아는 쪽(features/onboarding)이 한다. 여기서는 문자열 그대로 다룬다.
const CHOICE_KEY = 'onboarding-choice';

export interface OnboardingChoice {
  moment: string;
  glance: string;
}

function safeGet(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function saveChoice(choice: OnboardingChoice) {
  safeSet(CHOICE_KEY, JSON.stringify(choice));
}

export function readChoice(): OnboardingChoice | null {
  const raw = safeGet(CHOICE_KEY);
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (v && typeof v === 'object' && typeof (v as OnboardingChoice).moment === 'string' && typeof (v as OnboardingChoice).glance === 'string') {
      return { moment: (v as OnboardingChoice).moment, glance: (v as OnboardingChoice).glance };
    }
  } catch {
    // 깨진 값은 없는 것으로 본다.
  }
  return null;
}

/** 저장된 형식 번호(0~3). 없거나 범위를 벗어나면 null. */
export function readFormat(): number | null {
  const n = Number(safeGet(FORMAT_KEY));
  return safeGet(FORMAT_KEY) !== null && Number.isInteger(n) && n >= 0 && n <= 3 ? n : null;
}

/** "다시 고르기" — 장면·유형·형식 선택을 지운다(완료 표시는 남겨 온보딩이 다시 강제되지 않게 한다). */
export function clearChoice() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CHOICE_KEY);
    window.localStorage.removeItem(HOST_KEY);
    window.localStorage.removeItem(FORMAT_KEY);
  } catch {
    // 무시
  }
}

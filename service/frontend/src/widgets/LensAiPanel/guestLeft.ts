// 로그인하지 않은 방문자의 남은 무료 질문 수(화면 표시용). 실제 횟수는 서버가 세고, 여기에는 서버가 알려 준 값을 적어 둔다.
export const FREE_QUESTIONS = 3; // 서버 guest_quota.FREE_QUESTIONS 와 같은 값
const KEY = 'lens-ai-free-left';
const CHANGED = 'lens-ai-free-left-changed';

export function readGuestLeft(): number {
  try {
    const saved = window.localStorage.getItem(KEY);
    const n = saved === null ? FREE_QUESTIONS : Number(saved);
    return Number.isInteger(n) && n >= 0 && n <= FREE_QUESTIONS ? n : FREE_QUESTIONS;
  } catch {
    return 0; // 저장소를 못 쓰면 기기를 구분할 수 없어 로그인을 안내한다
  }
}

export function saveGuestLeft(left: number): void {
  try {
    window.localStorage.setItem(KEY, String(left));
  } catch {
    return;
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function subscribeGuestLeft(onChange: () => void): () => void {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener('storage', onChange); // 다른 탭에서 쓴 횟수
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener('storage', onChange);
  };
}

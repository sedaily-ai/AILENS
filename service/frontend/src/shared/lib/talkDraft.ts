// 한 탭에서 가장 최근에 넘긴 질문만 유지한다. 링크만으로는 질문을 복원할 수 없다.
const key = 'lens:talk:pending';
const lifetime = 10 * 60_000;

export function saveTalkDraft(question: string): string | null {
  try {
    const id = crypto.randomUUID();
    sessionStorage.setItem(key, JSON.stringify({ id, question, expires: Date.now() + lifetime }));
    return id;
  } catch {
    return null;
  }
}

export function readTalkDraft(id: string | null): string | undefined {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (!draft) return;
    if (!(draft.expires > Date.now())) sessionStorage.removeItem(key);
    else if (id && draft.id === id && typeof draft.question === 'string') return draft.question;
  } catch { /* 저장소를 사용할 수 없으면 질문 없이 방을 연다. */ }
}

/* 좌측 채팅창 텍스트 모델 선택지 — PromptChatLab.tsx(웹툰)과
   PromptTextLab.tsx(레터·팟캐스트·영상) 공용. admin/backend/routes/
   prompts.py::TEXT_MODELS와 정확히 같은 키를 써야 한다(한쪽만 고치면
   서버가 모르는 값이 와서 기본값으로 조용히 폴백한다 — resolve_text_model
   참고). 2026-09-22 — PromptChatLab.tsx에 있던 걸 공용 파일로 뺐다(내용
   변경 없음, 두 파일이 서로 다른 배열을 들고 있다가 갈라지는 걸 막는다). */
// 2026-09-24(후속) — 사용자 요청: "기존, 느릴 수 있음... 이런 텍스트도
// 빼면 안되나요?" 목록 옆 배지는 이제 헤더 배지가 실제 현재값을 보여주니
// 여기 라벨엔 모델명만 남긴다.
// 2026-09-27, 사용자 요청 — "클로드 4.6sonnet 빼시고요... 드롭다운에서도
// 삭제": sonnet-46 항목 제거 + 기본값을 opus-5로(admin/backend/routes/
// prompts.py::TEXT_MODELS/DEFAULT_TEXT_MODEL과 반드시 같은 키를 유지할 것).
export const TEXT_MODELS: { id: string; label: string }[] = [
  { id: "sonnet-5", label: "Claude Sonnet 5" },
  // 2026-10-23 — Haiku 5.5(application inference profile은 prompts.py에 등록).
  { id: "haiku-5-5", label: "Claude Haiku 5.5" },
];
// 2026-10-22 비용 최적화 — Opus 5를 목록에서 빼고 기본값을 sonnet-5로(prompts.py와 같은 키 유지).
// 2026-10-23 — Opus 5.5도 목록에서 뺐다(프롬프트 랩 테스트는 Sonnet 5 기준, prompts.py와 같은 키 유지).
export const DEFAULT_TEXT_MODEL = "sonnet-5";

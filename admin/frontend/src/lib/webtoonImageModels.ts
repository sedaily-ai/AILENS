/** 컷 이미지 생성 모델 선택지 — PromptChatLab(텍스트 페이지)과
 *  WebtoonCutGenerator(이미지 페이지, 2026-09-16 신설) 둘 다 쓴다.
 *  원래 PromptChatLab.tsx 안에만 있던 걸 공용으로 뺐다(2026-09-15,
 *  사용자 요청 — "다양하게 테스트를 해보려는게 목적.. 입력창쪽에..
 *  모델 선택가능하도록"). id는 routes/webtoon_lab.py::_IMAGE_MODELS와
 *  맞춘다. 이미지 모델은 GPT Image 하나만 쓴다(2026-12-07 결정,
 *  Stable Diffusion 계열·Nova Canvas는 2026-12-09 삭제). */
export interface WebtoonImageModel {
  id: string;
  label: string;
  /** 좁은 컨테이너(WebtoonCutGenerator의 컷 카드 <select>)용 축약 라벨 —
   *  없으면 label을 그대로 쓴다(2026-09-16, UI 디테일 정리 — 긴 라벨이
   *  340px 폭 카드 안에서 잘려 보이던 문제 수정). 이미지 미리보기 배지
   *  (PromptChatLab.tsx의 CutImagePreview)는 폭 제약이 없어 계속 label을
   *  그대로 쓴다. */
  shortLabel?: string;
  badge?: string;
  /** 2026-09-20, 사용자 요청 — "사용하지 않기로 한 모델이랑 사용하는거랑
   *  구분을 좀 해주시고... 비활성화된 색상을 좀 놔두거나": 모델 자체가
   *  기술적으로 막힌 게 아니라 "쓸 수는 있지만 정책상 안 쓰기로 확정한" 경우에만 켠다 —
   *  지금은 OpenAI(사업적 사용 불가, 2026-09-18 확정)뿐. CustomSelect가
   *  이 값을 보고 흐리게 렌더한다(선택 자체는 막지 않음 — 비교용으로는
   *  여전히 볼 수 있어야 하므로). */
  notInUse?: boolean;
}

export const IMAGE_MODELS: WebtoonImageModel[] = [
  { id: "gpt_image", label: "OpenAI GPT Image", shortLabel: "GPT Image", badge: "기본값" },
  {
    id: "openai_dalle3",
    label: "OpenAI (gpt-image-1)",
    badge: "사업상 미사용",
    notInUse: true,
  },
];

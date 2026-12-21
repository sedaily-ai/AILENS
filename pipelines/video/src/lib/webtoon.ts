// 웹툰 8컷 기반 영상(WebtoonVideo)의 각본 형식. 기존 NewsScript 와 별개이며 기존 컴포지션은 건드리지 않는다.
export type WebtoonCut = {
  image: string; // public/ 기준 상대 경로(staticFile) 또는 절대 URL
  narration: string;
  label: string; // 화면 라벨(2~4단어)
  audioFile?: string; // public/ 기준 상대 경로 — scripts/webtoon-audio.ts 가 채운다
  duration: number; // 나레이션 길이(초) — 오디오 길이로 채운다
};

export type WebtoonScript = {
  brand: string;
  source: string;
  disclaimer?: string;
  // 웹툰 원본 높이 중 그림이 차지하는 비율. 아래쪽은 자막이 구워진 어두운 띠라 잘라낸다(20128922 기준 1537/1839).
  pictureRatio: number;
  imageAspect: number; // 원본 가로/세로 (2304/1839)
  cuts: WebtoonCut[];
};

export const WEBTOON_FPS = 30;
export const CUT_PAD_SECONDS = 0.45; // 나레이션이 끝난 뒤 숨 쉬는 시간
export const END_CARD_SECONDS = 3;

export const webtoonCutFrames = (cut: WebtoonCut, fps = WEBTOON_FPS): number =>
  Math.max(Math.ceil((cut.duration + CUT_PAD_SECONDS) * fps), fps);

export const webtoonDurationInFrames = (script: WebtoonScript, fps = WEBTOON_FPS): number =>
  script.cuts.reduce((sum, c) => sum + webtoonCutFrames(c, fps), 0) + Math.round(END_CARD_SECONDS * fps);

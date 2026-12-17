// 빈 템플릿(public/memory/blank-frontpage-receipt.png, 1344×756)의 슬롯 좌표 — SPEC.md §2.5.
// 값은 템플릿 이미지에서 잰 픽셀이고, 화면에는 % 로 바꿔 쓴다. 템플릿을 바꾸거나 출력 크기를 바꿔도 이 파일 하나만 고치면 글자가 따라온다.

export const TEMPLATE_URL = '/memory/blank-frontpage-receipt.png';
export const TEMPLATE_SIZE = { width: 1344, height: 756 } as const;

export interface Box { x: number; y: number; w: number; h: number }
const box = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });

/** 화면에 잘라서 보여 주는 영역 — 1면 / 영수증 / 둘 다. */
export const REGIONS = {
  front: box(165, 45, 670, 667),
  receipt: box(895, 62, 282, 638),
  both: box(0, 0, TEMPLATE_SIZE.width, TEMPLATE_SIZE.height),
} as const;
export type Region = keyof typeof REGIONS;

/** 1면 — 제호 박스, 사진 박스, 하단 3단 칼럼(템플릿 속 칸 안쪽으로 여백을 둔다). */
export const FRONT = {
  mastBox: box(213, 98, 565, 84),
  mastLeft: box(224, 110, 126, 34),
  mastRight: box(640, 110, 126, 34),
  mastTitle: box(352, 101, 288, 58),
  mastDate: box(213, 199, 565, 17),
  photo: box(220, 242, 552, 202),
  columns: [box(221, 481, 160, 178), box(417, 481, 160, 178), box(614, 481, 160, 178)],
} as const;

/** 영수증 — 종이 위치와 점선으로 나뉜 다섯 구획(헤더, 메타, 사진·지표, 인사·인장, 바코드). */
export const RECEIPT = {
  sheet: box(908, 72, 256, 616),
  header: box(922, 86, 228, 80),
  meta: box(922, 181, 228, 78),
  photo: box(922, 272, 228, 62),
  indicators: box(922, 272, 228, 192),
  thanks: box(922, 482, 228, 36),
  seal: box(950, 518, 172, 50),
  barcode: box(922, 584, 228, 48),
  serial: box(922, 636, 228, 16),
} as const;

/** 지표 영역이 사진 아래에서 시작하도록 내리는 높이(사진이 있을 때). */
export const INDICATORS_BELOW_PHOTO = 72;

/** 슬롯을 캔버스 크기에 대한 % 위치로. origin을 주면 그 상자 안쪽 기준이다(영수증 종이 안에서 움직이는 층). */
export function place(slot: Box, origin: Box = box(0, 0, TEMPLATE_SIZE.width, TEMPLATE_SIZE.height)) {
  return {
    left: `${((slot.x - origin.x) / origin.w) * 100}%`,
    top: `${((slot.y - origin.y) / origin.h) * 100}%`,
    width: `${(slot.w / origin.w) * 100}%`,
    height: `${(slot.h / origin.h) * 100}%`,
  };
}

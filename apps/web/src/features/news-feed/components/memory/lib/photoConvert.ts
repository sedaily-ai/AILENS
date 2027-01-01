// 업로드한 사진 한 장을 서버 없이 이 기기에서 두 가지로 바꾼다(스펙 2.3).
//  ① 신문용 — 세피아 하프톤(굵은 망점). 특별판 1면 대표 사진.
//  ② 영수증용 — 1-bit 도트 디더링(Atkinson). 영수증 위쪽의 작은 사진.
// 캔버스에 다시 그려 저장하므로 EXIF(위치 정보 포함)는 결과물에 남지 않는다. 원본 파일은 어디에도 보내지 않는다.

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const PHOTO_TYPES = ['image/jpeg', 'image/png'] as const;

/** 종이·잉크 색(스펙 2.1 토큰). */
export const PAPER_RGB = [244, 241, 234] as const;
export const INK_RGB = [26, 26, 26] as const;

/** 파일을 쓸 수 있으면 null, 아니면 화면에 보일 안내. */
export function validatePhoto(file: { type: string; size: number }): string | null {
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return 'JPG나 PNG 사진만 올릴 수 있어요.';
  if (file.size > MAX_PHOTO_BYTES) return '사진은 10MB까지 올릴 수 있어요.';
  return null;
}

/** RGBA → 밝기(0 검정 ~ 255 흰색). */
export function toGray(rgba: Uint8ClampedArray): Uint8ClampedArray {
  const gray = new Uint8ClampedArray(rgba.length / 4);
  for (let i = 0; i < gray.length; i++) {
    const alpha = rgba[i * 4 + 3] / 255;
    // 투명한 곳은 종이색(밝음)으로 본다.
    gray[i] = (0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]) * alpha + 255 * (1 - alpha);
  }
  return gray;
}

/** 가운데(128)를 기준으로 대비를 키운다. factor 1이면 그대로. */
export function contrast(gray: Uint8ClampedArray, factor: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(gray.length);
  for (let i = 0; i < gray.length; i++) out[i] = (gray[i] - 128) * factor + 128;
  return out;
}

/**
 * Atkinson 디더링 — 1-bit. 돌려주는 배열의 1이 잉크(어두운 점), 0이 종이다.
 * 오차의 6/8만 이웃 여섯 칸에 나눠 퍼뜨려서 하이라이트와 그림자가 깔끔하게 남는다(초기 맥 느낌).
 */
export function atkinson(gray: Uint8ClampedArray, width: number, height: number): Uint8Array {
  const work = Float32Array.from(gray);
  const bits = new Uint8Array(gray.length);
  const spread: Array<[number, number]> = [[1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      const old = work[index];
      const next = old >= 128 ? 255 : 0;
      bits[index] = next === 0 ? 1 : 0;
      const error = (old - next) / 8;
      for (const [dx, dy] of spread) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && nx < width && ny < height) work[ny * width + nx] += error;
      }
    }
  }
  return bits;
}

export interface Dot { x: number; y: number; r: number }

/** 하프톤 — cell 크기 칸마다 평균 밝기로 망점 반지름을 정한다(어두울수록 큼). 거의 흰 칸은 점이 없다. */
export function halftoneDots(gray: Uint8ClampedArray, width: number, height: number, cell: number): Dot[] {
  const dots: Dot[] = [];
  for (let top = 0; top < height; top += cell) {
    for (let left = 0; left < width; left += cell) {
      let sum = 0, count = 0;
      for (let y = top; y < Math.min(top + cell, height); y++) for (let x = left; x < Math.min(left + cell, width); x++) { sum += gray[y * width + x]; count++; }
      const dark = 1 - sum / count / 255;
      // 면적이 어둠에 비례하도록 반지름은 제곱근. 대각선 길이의 절반을 넘지 않게 한다.
      const r = Math.sqrt(dark) * cell * 0.72;
      if (r >= 0.6) dots.push({ x: left + cell / 2, y: top + cell / 2, r });
    }
  }
  return dots;
}

async function loadBitmap(file: File): Promise<ImageBitmap | HTMLImageElement> {
  // 휴대폰 사진의 회전 정보(EXIF)를 반영해 바로 세워서 그린다.
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* 아래 방법으로 */ }
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('사진을 읽지 못했어요.'));
      image.src = url;
    });
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

function sizeOf(source: ImageBitmap | HTMLImageElement) {
  return 'naturalWidth' in source ? { width: source.naturalWidth, height: source.naturalHeight } : { width: source.width, height: source.height };
}

function grayOf(source: ImageBitmap | HTMLImageElement, width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.fillStyle = `rgb(${PAPER_RGB.join(',')})`;
  context.fillRect(0, 0, width, height);
  context.drawImage(source, 0, 0, width, height);
  return toGray(context.getImageData(0, 0, width, height).data);
}

export interface ConvertedPhoto {
  /** 신문용 세피아 하프톤(JPEG data URL). */
  news: string;
  /** 영수증용 1-bit 도트(PNG data URL). */
  receipt: string;
  /** 서랍에 오래 두는 작은 신문용 사본(JPEG data URL, 가로 480px). */
  thumb: string;
  /** 가로 / 세로. */
  ratio: number;
}

const THUMB_WIDTH = 480;

/** 사진 한 장을 두 가지로 바꾼다. 읽지 못하거나 브라우저가 캔버스를 못 쓰면 null(1면·영수증은 사진 없이도 만들 수 있다). */
export async function convertPhoto(file: File): Promise<ConvertedPhoto | null> {
  if (validatePhoto(file)) return null;
  try {
    const source = await loadBitmap(file);
    const original = sizeOf(source);
    if (!original.width || !original.height) return null;

    // ① 신문용 — 긴 변 1000px 이내로 줄여 망점 칸(8px)으로 나눈다.
    const scale = Math.min(1, 1000 / Math.max(original.width, original.height));
    const width = Math.max(8, Math.round(original.width * scale)), height = Math.max(8, Math.round(original.height * scale));
    const gray = grayOf(source, width, height);
    if (!gray) return null;
    const news = document.createElement('canvas');
    news.width = width; news.height = height;
    const nc = news.getContext('2d');
    if (!nc) return null;
    nc.fillStyle = `rgb(${PAPER_RGB.join(',')})`; nc.fillRect(0, 0, width, height);
    nc.fillStyle = `rgb(${INK_RGB.join(',')})`;
    for (const dot of halftoneDots(contrast(gray, 1.25), width, height, 8)) { nc.beginPath(); nc.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2); nc.fill(); }
    // 세피아 — 종이에 바랜 잉크 색을 곱해 얹는다.
    nc.globalCompositeOperation = 'multiply'; nc.fillStyle = 'rgb(226, 206, 170)'; nc.fillRect(0, 0, width, height);

    // ② 영수증용 — 가로 96칸으로 줄여 1-bit로 만든 뒤, 칸 하나를 4px 네모로 키운다(nearest-neighbor 느낌).
    const dotsWide = 96, dotsHigh = Math.max(8, Math.round(dotsWide * original.height / original.width));
    const small = grayOf(source, dotsWide, dotsHigh);
    if (!small) return null;
    const bits = atkinson(contrast(small, 1.15), dotsWide, dotsHigh);
    const cell = 4;
    const receipt = document.createElement('canvas');
    receipt.width = dotsWide * cell; receipt.height = dotsHigh * cell;
    const rc = receipt.getContext('2d');
    if (!rc) return null;
    rc.fillStyle = `rgb(${PAPER_RGB.join(',')})`; rc.fillRect(0, 0, receipt.width, receipt.height);
    rc.fillStyle = `rgb(${INK_RGB.join(',')})`;
    for (let y = 0; y < dotsHigh; y++) for (let x = 0; x < dotsWide; x++) if (bits[y * dotsWide + x]) rc.fillRect(x * cell, y * cell, cell, cell);

    // 서랍용 작은 사본 — 신문용 변환본을 가로 480px로 줄인다(저장소 용량).
    const thumbWidth = Math.min(THUMB_WIDTH, width), thumbHeight = Math.round(height * thumbWidth / width);
    const thumb = document.createElement('canvas');
    thumb.width = thumbWidth; thumb.height = thumbHeight;
    thumb.getContext('2d')?.drawImage(news, 0, 0, thumbWidth, thumbHeight);

    if ('close' in source) source.close();
    return { news: news.toDataURL('image/jpeg', 0.82), receipt: receipt.toDataURL('image/png'), thumb: thumb.toDataURL('image/jpeg', 0.7), ratio: original.width / original.height };
  } catch {
    return null;
  }
}

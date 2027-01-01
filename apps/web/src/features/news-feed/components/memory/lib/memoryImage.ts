import { barcodeBars } from '../../birthday/lib/dayReceipt';
import { FRONT_PAGE_RULES, weekdayOf } from '../../birthday/lib/birthdayFrontPage';
import { IMAGE_SIZE, dashedLine, seeded, spaced, wrap } from '../../birthday/lib/receiptImage';
import type { MemoryArticle } from './dayArticles';
import type { IndicatorRow } from './indicators';
import { anonymousHandle, type Visibility } from './memoryModel';

// 9:16 인스타 스토리 PNG(1080x1920) — 1면과 영수증을 한 장에 합성한다(스펙 3.2).
// 스토리 상·하단 UI가 가리는 위아래 250px 안전영역에는 핵심 요소(제호·헤드라인·영수증·인장)를 두지 않는다.
// 화면(MemoryFrontPage·MemoryReceipt)과 같은 모양을 캔버스로 다시 그린 것이라 화면 디자인을 바꾸면 여기도 맞춘다.

export const SAFE = 250;
const PAPER = '#f4f1ea', INK = '#1a1a1a', RULE = '#d9d4c7', RULE_STRONG = '#b9b3a3', STAMP = '#b91c1c', MUTED = '#6b665a', RECEIPT_PAPER = '#fbf9f3', FRONT_PAPER = '#f7f3e8';
const SERIF = '"Noto Serif KR", "Apple Myungjo", Batang, serif';
const SANS = 'Pretendard, -apple-system, "Apple SD Gothic Neo", sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, "SF Mono", Menlo, Consolas, "Courier New", monospace';
const koDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };

export interface MemoryImageInput {
  date: string; headline: string; subline?: string; serial: string; createdAt: string; visibility: Visibility; level: number;
  /** 아직 서랍에 저장하기 전이면 인장을 흐리게('예고') 찍는다. */
  preview: boolean;
  /** 신문용·영수증용 변환 사진(데이터 URL). */
  newsPhoto: string | null; receiptPhoto: string | null;
  articles: MemoryArticle[]; rows: IndicatorRow[];
}

function loadImage(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(image.naturalWidth > 0 ? image : null);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/** 이미지를 박스에 꽉 차게(cover) 그린다. */
function drawCover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const sw = w / scale, sh = h / scale;
  ctx.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
}

/** 영수증 종이 — 위아래 모두 톱니. */
function receiptPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, tooth = 22) {
  const teeth = Math.round(w / tooth), step = w / teeth;
  ctx.beginPath();
  ctx.moveTo(x, y + 10);
  for (let i = 0; i < teeth; i++) { ctx.lineTo(x + step * (i + 0.5), y); ctx.lineTo(x + step * (i + 1), y + 10); }
  ctx.lineTo(x + w, y + h - 10);
  for (let i = teeth; i > 0; i--) { ctx.lineTo(x + step * (i - 0.5), y + h); ctx.lineTo(x + step * (i - 1), y + h - 10); }
  ctx.closePath();
}

function rule(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number, thickness: number, color = INK) {
  ctx.fillStyle = color; ctx.fillRect(x1, y, x2 - x1, thickness);
}

/** 영수증 인장 — 붉은 이중 테두리, 살짝 기울임, 잉크가 덜 묻은 얼룩. */
function drawStamp(ctx: CanvasRenderingContext2D, level: number, cx: number, cy: number, preview: boolean) {
  const w = 300, h = 120;
  const off = document.createElement('canvas');
  off.width = w; off.height = h;
  const o = off.getContext('2d');
  if (!o) return;
  o.strokeStyle = STAMP; o.fillStyle = STAMP;
  o.lineWidth = 6; o.beginPath(); o.roundRect(4, 4, w - 8, h - 8, 12); o.stroke();
  o.lineWidth = 2; o.beginPath(); o.roundRect(14, 14, w - 28, h - 28, 6); o.stroke();
  o.textAlign = 'center';
  o.font = `800 24px ${SERIF}`; o.fillText('★ 영수증 수집가 ★', w / 2, 52);
  o.font = `900 46px ${SERIF}`; o.fillText(`Lv.${level}`, w / 2, 98);
  const rand = seeded(level * 7919 + 13);
  o.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 110; i++) { o.beginPath(); o.arc(rand() * w, rand() * h, 0.7 + rand() * 2.2, 0, Math.PI * 2); o.fill(); }
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(-0.07);
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = preview ? 0.5 : 0.92;
  ctx.drawImage(off, -w / 2, -h / 2);
  ctx.restore();
}

/** 1면 — 제호·발행일·헤드라인·사진. 높이를 돌려준다. */
function drawFront(ctx: CanvasRenderingContext2D, input: MemoryImageInput, photo: HTMLImageElement | null, x: number, y: number, w: number) {
  const pad = 36, ix = x + pad, iw = w - pad * 2, cx = x + w / 2;
  const headlineRows = (() => { ctx.font = `900 70px ${SERIF}`; return wrap(ctx, input.headline, iw, 2); })();
  const photoH = 340;
  const h = 46 + 56 + 120 + 50 + 28 + headlineRows.length * 84 + (input.subline ? 52 : 14) + photoH + 40;
  // 종이 + 어긋난 그림자.
  ctx.fillStyle = RULE_STRONG; ctx.fillRect(x + 8, y + 8, w, h);
  ctx.fillStyle = FRONT_PAPER; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);

  let cursor = y + 54;
  ctx.font = `500 21px ${SERIF}`; ctx.fillStyle = INK;
  ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  const left = `창간 ${koDate(FRONT_PAGE_RULES.founded)}`, right = '나만의 특별판';
  ctx.strokeRect(ix, cursor - 28, ctx.measureText(left).width + 28, 42);
  ctx.textAlign = 'left'; ctx.fillText(left, ix + 14, cursor);
  const rw = ctx.measureText(right).width + 28;
  ctx.strokeRect(ix + iw - rw, cursor - 28, rw, 42);
  ctx.fillText(right, ix + iw - rw + 14, cursor);
  cursor += 100;
  ctx.font = `900 118px ${SERIF}`; ctx.fillStyle = INK;
  spaced(ctx, '서울경제', cx, cursor, 14, 'center');
  cursor += 52;
  ctx.font = `500 29px ${SERIF}`;
  ctx.textAlign = 'center'; ctx.fillText(`${koDate(input.date)} ${weekdayOf(input.date)}요일`, cx, cursor);
  cursor += 22;
  rule(ctx, ix, ix + iw, cursor, 6); rule(ctx, ix, ix + iw, cursor + 10, 1.5);
  cursor += 40;
  ctx.font = `900 70px ${SERIF}`; ctx.fillStyle = INK; ctx.textAlign = 'center';
  headlineRows.forEach((row, index) => ctx.fillText(row, cx, cursor + 46 + index * 84));
  cursor += headlineRows.length * 84 + 4;
  if (input.subline) { ctx.font = `500 26px ${SERIF}`; ctx.fillStyle = '#3a3830'; ctx.fillText(`— ${input.subline.slice(0, 30)} —`, cx, cursor + 28); cursor += 50; } else cursor += 10;
  ctx.fillStyle = RULE; ctx.fillRect(ix, cursor, iw, photoH);
  if (photo) { ctx.save(); ctx.beginPath(); ctx.rect(ix, cursor, iw, photoH); ctx.clip(); drawCover(ctx, photo, ix, cursor, iw, photoH); ctx.restore(); }
  else { ctx.font = `500 24px ${SANS}`; ctx.fillStyle = MUTED; ctx.fillText('사진 없이 만든 1면', cx, cursor + photoH / 2 + 8); }
  ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(ix, cursor, iw, photoH);
  return h;
}

/** 그날 서울경제 기사 3건 — 제목만. */
function drawArticles(ctx: CanvasRenderingContext2D, articles: MemoryArticle[], x: number, y: number, w: number) {
  ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.font = `800 28px ${SERIF}`;
  ctx.fillText('그날의 서울경제', x, y);
  rule(ctx, x, x + w, y + 14, 3);
  let cursor = y + 56;
  if (articles.length === 0) { ctx.font = `500 22px ${SANS}`; ctx.fillStyle = MUTED; ctx.fillText('그날 지면 아카이브가 비어 있어요', x, cursor); return; }
  articles.slice(0, 3).forEach((article, index) => {
    ctx.font = `800 26px ${SERIF}`; ctx.fillStyle = INK;
    wrap(ctx, article.title, w, 3).forEach((row, i) => ctx.fillText(row, x, cursor + i * 36));
    const lines = wrap(ctx, article.title, w, 3).length;
    cursor += lines * 36 + 18;
    if (index < 2) { dashedLine(ctx, x, x + w, cursor - 8); cursor += 20; }
  });
}

/** 영수증 — 높이를 돌려준다. draw=false면 높이만 잰다. */
function paintReceipt(ctx: CanvasRenderingContext2D, input: MemoryImageInput, photo: HTMLImageElement | null, x: number, y: number, w: number, draw: boolean) {
  const pad = 30, ix = x + pad, iw = w - pad * 2, cx = x + w / 2;
  let cursor = y + 62;
  const set = (font: string, color: string) => { ctx.font = font; if (draw) ctx.fillStyle = color; };
  set(`800 28px ${SERIF}`, INK); if (draw) { ctx.textAlign = 'center'; ctx.fillText('서울경제 뉴스 발행 영수증', cx, cursor); }
  cursor += 28;
  set(`500 15px ${MONO}`, MUTED); if (draw) spaced(ctx, 'SEOUL ECONOMY NEWS RECEIPT', cx, cursor, 1.5, 'center');
  cursor += 24; if (draw) dashedLine(ctx, ix, ix + iw, cursor); cursor += 34;
  const time = new Date(Date.parse(input.createdAt) + 9 * 3_600_000).toISOString().slice(11, 19);
  const meta: Array<[string, string]> = [['발행일', `${input.date} ${time}`], ['추억 번호', input.serial], ['기록자', input.visibility === 'public' ? `익명 ${anonymousHandle(input.serial)}` : '나만 보기']];
  for (const [label, value] of meta) {
    set(`500 19px ${MONO}`, MUTED); if (draw) { ctx.textAlign = 'left'; ctx.fillText(label, ix, cursor); }
    set(`500 19px ${MONO}`, INK); if (draw) { ctx.textAlign = 'right'; ctx.fillText(value, ix + iw, cursor); }
    cursor += 30;
  }
  if (photo) {
    cursor += 4; if (draw) dashedLine(ctx, ix, ix + iw, cursor); cursor += 20;
    const pw = Math.min(iw, 250), ph = Math.min(220, pw * photo.naturalHeight / photo.naturalWidth);
    if (draw) { ctx.imageSmoothingEnabled = false; ctx.drawImage(photo, cx - pw / 2, cursor, pw, ph); ctx.imageSmoothingEnabled = true; ctx.strokeStyle = RULE_STRONG; ctx.lineWidth = 1; ctx.strokeRect(cx - pw / 2, cursor, pw, ph); }
    cursor += ph + 8;
  }
  cursor += 4; if (draw) dashedLine(ctx, ix, ix + iw, cursor); cursor += 36;
  if (input.rows.length === 0) { set(`500 18px ${SANS}`, MUTED); if (draw) { ctx.textAlign = 'center'; ctx.fillText('이 날은 기록된 지표가 없어요', cx, cursor); } cursor += 30; }
  for (const row of input.rows) {
    set(`600 22px ${SANS}`, INK); if (draw) { ctx.textAlign = 'left'; ctx.fillText(row.label, ix, cursor); }
    set(`800 24px ${MONO}`, INK); if (draw) { ctx.textAlign = 'right'; ctx.fillText(row.value, ix + iw, cursor); }
    cursor += 24;
    set(`500 14px ${SANS}`, MUTED);
    for (const line of wrap(ctx, `${row.basis} · 출처 ${row.source}`, iw, 2)) { if (draw) { ctx.textAlign = 'left'; ctx.fillText(line, ix, cursor); } cursor += 20; }
    cursor += 12;
  }
  cursor += 2; if (draw) dashedLine(ctx, ix, ix + iw, cursor); cursor += 30;
  set(`500 16px ${SANS}`, MUTED);
  if (draw) { ctx.textAlign = 'center'; ctx.fillText('그날의 기록이 오늘의 1면이 됩니다.', cx, cursor); }
  cursor += 20;
  if (draw) ctx.fillText('서울경제 타임머신', cx, cursor);
  cursor += 30;
  const stampY = cursor + 54;
  cursor += 124;
  const barTop = cursor;
  if (draw) {
    const { bars, width: period } = barcodeBars(input.serial);
    ctx.fillStyle = INK;
    for (let offset = 0; ix + offset * 2 < ix + iw; offset += period) {
      for (const bar of bars) { const bx = ix + (offset + bar.x) * 2; if (bx + bar.w * 2 > ix + iw) break; ctx.fillRect(bx, barTop, bar.w * 2, 52); }
    }
  }
  cursor += 52 + 28;
  set(`500 15px ${MONO}`, MUTED); if (draw) spaced(ctx, input.serial.replace('-', ''), cx, cursor, 4, 'center');
  cursor += 34;
  return { height: cursor - y, stampY };
}

/** 1면 + 영수증 9:16 PNG. 모든 사진은 먼저 읽어 둔 뒤 그린다. */
export async function drawMemoryImage(canvas: HTMLCanvasElement, input: MemoryImageInput) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = IMAGE_SIZE.width; canvas.height = IMAGE_SIZE.height;
  const [newsPhoto, receiptPhoto] = await Promise.all([loadImage(input.newsPhoto), loadImage(input.receiptPhoto)]);
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, IMAGE_SIZE.width, IMAGE_SIZE.height);
  ctx.textBaseline = 'alphabetic';

  // 위 — 1면. 위쪽 안전영역(250px) 아래에서 시작한다.
  const frontHeight = drawFront(ctx, input, newsPhoto, 70, SAFE, 940);

  // 왼쪽 아래 — 그날 서울경제 기사 3건.
  const lowerTop = SAFE + frontHeight + 70;
  drawArticles(ctx, input.articles, 90, lowerTop + 20, 400);

  // 오른쪽 아래 — 살짝 기울어진 영수증. 아래쪽 안전영역(1670px)을 넘지 않는다.
  const width = 470, left = 1010 - width - 6;
  const probe = paintReceipt(ctx, input, receiptPhoto, 0, 0, width, false);
  const top = Math.max(SAFE + frontHeight - 40, Math.min(lowerTop - 30, IMAGE_SIZE.height - SAFE - probe.height - 6));
  ctx.save();
  ctx.translate(left + width / 2, top + probe.height / 2); ctx.rotate(0.035); ctx.translate(-(left + width / 2), -(top + probe.height / 2));
  ctx.fillStyle = 'rgba(26, 26, 26, .22)'; receiptPath(ctx, left + 8, top + 8, width, probe.height); ctx.fill();
  ctx.fillStyle = RECEIPT_PAPER; receiptPath(ctx, left, top, width, probe.height); ctx.fill();
  ctx.strokeStyle = RULE_STRONG; ctx.lineWidth = 1; receiptPath(ctx, left, top, width, probe.height); ctx.stroke();
  const painted = paintReceipt(ctx, input, receiptPhoto, left, top, width, true);
  drawStamp(ctx, input.level, left + width / 2, painted.stampY, input.preview);
  ctx.restore();

  // 맨 아래 — 출처 한 줄(아래쪽 안전영역 위).
  ctx.textAlign = 'left'; ctx.fillStyle = MUTED; ctx.font = `500 20px ${SANS}`;
  ctx.fillText('서울경제 타임머신 · ailens.sedaily.ai/timemachine', 90, IMAGE_SIZE.height - SAFE + 40);
}

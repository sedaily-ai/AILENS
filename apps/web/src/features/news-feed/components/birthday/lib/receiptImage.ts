import { STAMP_COMPLETE, newestFirst, stampBoard, type CollectedReceipt } from './receiptCollection';
import { barcodeBars, dayReceiptContent, issuedDate, type DayReceiptContent } from './dayReceipt';

// 영수증 한 장과 수첩 전체를 1080x1920 이미지로 그린다(인스타 스토리·카톡 공유 크기, 기존 생일 카드와 같다).
// 화면의 영수증(DayReceipt)·수첩(BirthdayCollection)과 같은 모양을 캔버스로 다시 그린 것이라, 화면 디자인을 바꾸면 여기도 맞춘다.

export const IMAGE_SIZE = { width: 1080, height: 1920 } as const;

const SANS = 'Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif';
const SERIF = '"Noto Serif KR", "Apple Myungjo", serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
const INK = '#1c1a16', PAPER = '#fffdf6', GOLD = '#ffd84d', BLUE = '#1d4ed8', MUTED = '#756e5f', SOFT = '#8a8372', DASH = '#b3ab98', NOTEBOOK = '#f1e8d0';
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const weekdayOf = (date: string) => WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];

/** 이미지에 쓰는 글꼴을 미리 받는다(웹 글꼴은 글자 범위별로 나뉘어 내려오므로 들어갈 글자를 함께 넘긴다). */
export async function loadImageFonts(sample: string) {
  const fonts = ['800 40px Pretendard', '600 24px Pretendard', '900 60px "Noto Serif KR"', '700 30px "Noto Serif KR"'];
  await Promise.all(fonts.map(font => document.fonts.load(font, sample).catch(() => []))).catch(() => undefined);
}

/** 같은 시드면 같은 값 — 도장 잉크 얼룩이 다시 그려도 바뀌지 않게 한다. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Align = 'left' | 'center' | 'right';

/** 글자 사이를 벌려 쓴다(canvas letterSpacing은 브라우저마다 지원이 달라 직접 그린다). */
export function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number, align: Align = 'left') {
  const chars = [...text];
  const widths = chars.map(char => ctx.measureText(char).width);
  const total = widths.reduce((sum, width) => sum + width, 0) + spacing * (chars.length - 1);
  let cursor = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  ctx.textAlign = 'left';
  chars.forEach((char, index) => { ctx.fillText(char, cursor, y); cursor += widths[index] + spacing; });
}

/** 글자 단위 줄바꿈 — lines줄까지, 넘치면 말줄임표. */
export function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, lines: number) {
  const rows: string[] = [];
  let current = '';
  for (const char of text) {
    if (ctx.measureText(current + char).width > maxWidth) { rows.push(current); current = char.trimStart(); } else current += char;
  }
  if (current) rows.push(current);
  const shown = rows.slice(0, lines);
  if (rows.length > lines) shown[lines - 1] = `${shown[lines - 1].slice(0, -1)}…`;
  return shown;
}

export function dashedLine(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number) {
  ctx.save();
  ctx.strokeStyle = DASH; ctx.lineWidth = 3; ctx.setLineDash([12, 9]);
  ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
  ctx.restore();
}
function dottedLeader(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number) {
  ctx.save();
  ctx.fillStyle = '#8f8878';
  for (let x = x1; x < x2; x += 11) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

/** 종이 모양 — 위는 곧고 아래는 톱니. */
function paperPath(ctx: CanvasRenderingContext2D, left: number, top: number, width: number, bottom: number, tooth = 36) {
  const base = bottom - 18;
  ctx.beginPath();
  ctx.moveTo(left, top); ctx.lineTo(left + width, top); ctx.lineTo(left + width, base);
  const teeth = Math.round(width / tooth), step = width / teeth;
  for (let i = 0; i < teeth; i++) {
    const x = left + width - i * step;
    ctx.lineTo(x - step / 2, bottom); ctx.lineTo(x - step, base);
  }
  ctx.closePath();
}

function drawBackground(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 0, IMAGE_SIZE.width, IMAGE_SIZE.height);
}

function drawFooter(ctx: CanvasRenderingContext2D, url: string) {
  ctx.fillStyle = 'rgba(28, 26, 22, .72)';
  ctx.font = `700 30px ${SANS}`;
  spaced(ctx, 'AI LENS · 타임머신 영수증', 540, 1790, 4, 'center');
  ctx.font = `500 26px ${SANS}`;
  ctx.fillText(url, 540 - ctx.measureText(url).width / 2, 1836);
}

/** 도장 — 이중 테두리 직사각형. 잉크가 덜 묻은 얼룩을 시드로 고정해 뚫는다. */
function drawSeal(ctx: CanvasRenderingContext2D, date: string, cx: number, cy: number) {
  const w = 400, h = 170;
  const off = document.createElement('canvas');
  off.width = w; off.height = h;
  const o = off.getContext('2d');
  if (!o) return;
  o.strokeStyle = BLUE; o.fillStyle = BLUE;
  o.lineWidth = 8; o.beginPath(); o.roundRect(6, 6, w - 12, h - 12, 22); o.stroke();
  o.lineWidth = 3; o.beginPath(); o.roundRect(22, 22, w - 44, h - 44, 12); o.stroke();
  o.textAlign = 'center';
  o.font = `900 62px ${SERIF}`;
  const label = '발급 완료';
  const widths = [...label].map(char => o.measureText(char).width);
  let cursor = w / 2 - (widths.reduce((s, v) => s + v, 0) + 8 * (label.length - 1)) / 2;
  o.textAlign = 'left';
  [...label].forEach((char, i) => { o.fillText(char, cursor, 98); cursor += widths[i] + 8; });
  o.font = `500 24px ${MONO}`;
  o.textAlign = 'center';
  o.fillText(date.replaceAll('-', '.'), w / 2, 134);
  const rand = seeded(Number(date.replaceAll('-', '')));
  o.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 170; i++) { o.beginPath(); o.arc(rand() * w, rand() * h, 0.8 + rand() * 2.6, 0, Math.PI * 2); o.fill(); }
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(-0.19);
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.92;
  ctx.drawImage(off, -w / 2, -h / 2);
  ctx.restore();
}

export interface ReceiptImageInput { date: string; no: number; issuedAt?: string; headline?: string | null; today: string }

/** 영수증 안쪽 내용을 top부터 그리고 끝 y를 돌려준다. draw=false면 높이만 잰다. */
function paintReceipt(ctx: CanvasRenderingContext2D, input: ReceiptImageInput, content: DayReceiptContent, left: number, width: number, top: number, draw: boolean) {
  const pad = 58, x1 = left + pad, x2 = left + width - pad, cx = left + width / 2;
  const { date } = input;
  let y = top + 96;
  const fill = (color: string) => { if (draw) ctx.fillStyle = color; };

  ctx.font = `800 58px ${SERIF}`; fill(INK);
  if (draw) spaced(ctx, 'AI LENS', cx, y, 30, 'center');
  y += 46;
  ctx.font = `600 22px ${SANS}`; fill(MUTED);
  if (draw) spaced(ctx, 'TIME RECEIPT · 타임머신 영수증', cx, y, 3, 'center');
  y += 30;
  if (draw) { ctx.fillStyle = INK; ctx.fillRect(x1, y, x2 - x1, 3); ctx.fillRect(x1, y + 9, x2 - x1, 3); }
  y += 56;

  ctx.font = `500 26px ${MONO}`; fill('#6e6759');
  if (draw) {
    ctx.textAlign = 'left'; ctx.fillText(`No.${String(input.no).padStart(3, '0')}`, x1, y);
    ctx.textAlign = 'right'; ctx.fillText(`발급 ${issuedDate(input.issuedAt, input.today).replaceAll('-', '.')}`, x2, y);
  }
  y += 100;

  ctx.font = `800 104px ${SERIF}`; fill(INK);
  if (draw) { ctx.textAlign = 'center'; ctx.fillText(date.replaceAll('-', '.'), cx, y); }
  y += 54;
  ctx.font = `600 26px ${SANS}`; fill(MUTED);
  if (draw) spaced(ctx, `${weekdayOf(date)}요일`, cx, y, 12, 'center');
  y += 46;

  if (draw) dashedLine(ctx, x1, x2, y);
  y += 54;
  if (content.lines.length === 0) {
    ctx.font = `500 28px ${SANS}`; fill(MUTED);
    if (draw) { ctx.textAlign = 'center'; ctx.fillText('이 날은 모아 둔 숫자가 없어요.', cx, y); }
    y += 40;
  }
  for (const line of content.lines) {
    if (line.wide) {
      ctx.font = `600 28px ${SANS}`; fill('#3d3930');
      if (draw) { ctx.textAlign = 'left'; ctx.fillText(line.label, x1, y); }
      y += 14;
      ctx.font = `700 33px ${SERIF}`;
      for (const row of wrap(ctx, line.value, x2 - x1, 3)) {
        y += 50;
        fill(INK);
        if (draw) { ctx.textAlign = 'left'; ctx.fillText(row, x1, y); }
      }
      y += 54;
    } else {
      ctx.font = `600 31px ${SANS}`; fill('#3d3930');
      const labelWidth = ctx.measureText(line.label).width;
      if (draw) { ctx.textAlign = 'left'; ctx.fillText(line.label, x1, y); }
      ctx.font = `800 36px ${SANS}`;
      const valueWidth = ctx.measureText(line.value).width;
      if (draw) {
        fill(INK); ctx.textAlign = 'right'; ctx.fillText(line.value, x2, y);
        dottedLeader(ctx, x1 + labelWidth + 14, x2 - valueWidth - 14, y - 6);
      }
      if (line.detail) {
        y += 34;
        ctx.font = `500 22px ${SANS}`; fill(SOFT);
        if (draw) { ctx.textAlign = 'left'; ctx.fillText(line.detail, x1, y); }
      }
      y += 62;
    }
  }
  y -= 20;
  if (draw) dashedLine(ctx, x1, x2, y);
  y += 40;

  // 합계 — 위 실선, 아래 이중선.
  if (draw) { ctx.fillStyle = INK; ctx.fillRect(x1, y, x2 - x1, 2); }
  y += 62;
  ctx.font = `600 28px ${SANS}`; fill(INK);
  if (draw) { ctx.textAlign = 'left'; ctx.fillText('그날로부터', x1, y); }
  ctx.font = `800 52px ${SERIF}`;
  if (draw) { ctx.textAlign = 'right'; ctx.fillText(content.elapsed, x2, y + 2); }
  y += 26;
  if (draw) { ctx.fillStyle = INK; ctx.fillRect(x1, y, x2 - x1, 3); ctx.fillRect(x1, y + 9, x2 - x1, 3); }
  y += 52;

  if (content.sources.length) {
    ctx.font = `500 22px ${SANS}`; fill(SOFT);
    for (const row of wrap(ctx, `출처 ${content.sources.join(' · ')}`, x2 - x1, 2)) {
      if (draw) { ctx.textAlign = 'center'; ctx.fillText(row, cx, y); }
      y += 32;
    }
    y += 14;
  }

  // 바코드 — 화면과 같은 막대(barcodeBars)를 3배로 키워 반복한다.
  const barTop = y, barHeight = 116;
  if (draw) {
    const { bars, width: period } = barcodeBars(date);
    const scale = 3;
    ctx.fillStyle = '#111827';
    for (let offset = 0; x1 + offset * scale < x2; offset += period) {
      for (const bar of bars) {
        const bx = x1 + (offset + bar.x) * scale;
        if (bx + bar.w * scale > x2) break;
        ctx.fillRect(bx, barTop, bar.w * scale, barHeight);
      }
    }
  }
  y += barHeight + 44;
  ctx.font = `500 24px ${MONO}`; fill('#6e6759');
  if (draw) spaced(ctx, date.replaceAll('-', ''), cx, y, 14, 'center');
  y += 48;
  ctx.font = `500 24px ${SANS}`; fill(MUTED);
  if (draw) { ctx.textAlign = 'center'; ctx.fillText('그날을 이용해 주셔서 감사합니다', cx, y); }
  y += 60;
  return { bottom: y, barTop };
}

/** 영수증 한 장 이미지 — 금빛 바탕 가운데에 살짝 기울어진 영수증, 도장은 맨 위에 찍힌다. */
export function drawReceiptImage(canvas: HTMLCanvasElement, input: ReceiptImageInput) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = IMAGE_SIZE.width; canvas.height = IMAGE_SIZE.height;
  drawBackground(ctx);
  const content = dayReceiptContent(input.date, input.headline ?? null, input.today);
  const width = 800, left = (IMAGE_SIZE.width - width) / 2;
  ctx.textBaseline = 'alphabetic';
  const measured = paintReceipt(ctx, input, content, left, width, 0, false);
  const height = measured.bottom;
  const top = Math.max(150, Math.round((IMAGE_SIZE.height - 120 - height) / 2));
  const bottom = top + height;
  ctx.save();
  ctx.translate(IMAGE_SIZE.width / 2, (top + bottom) / 2); ctx.rotate(0.014); ctx.translate(-IMAGE_SIZE.width / 2, -(top + bottom) / 2);
  // 단단한 오프셋 그림자 → 종이.
  ctx.fillStyle = 'rgba(120, 80, 0, .35)'; paperPath(ctx, left, top + 12, width, bottom + 12); ctx.fill();
  ctx.fillStyle = PAPER; paperPath(ctx, left, top, width, bottom); ctx.fill();
  const painted = paintReceipt(ctx, input, content, left, width, top, true);
  drawSeal(ctx, input.date, left + width - 250, painted.barTop - 78);
  ctx.restore();
  drawFooter(ctx, 'ailens.sedaily.ai/timemachine');
}

/** 도장 하나 — 이중 고리, 완성이면 바깥에 한 겹 더. */
function drawStamp(ctx: CanvasRenderingContext2D, cx: number, cy: number, label: string, count: number, done: boolean, tilt: number) {
  const r = 78;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(tilt);
  ctx.textAlign = 'center';
  if (count === 0) {
    ctx.fillStyle = 'rgba(110, 80, 30, .1)'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(100, 72, 24, .5)'; ctx.font = `700 26px ${SANS}`; ctx.fillText(label, 0, 9);
    ctx.restore();
    return;
  }
  ctx.strokeStyle = BLUE; ctx.fillStyle = BLUE;
  ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r - 12, 0, Math.PI * 2); ctx.stroke();
  if (done) { ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r + 14, 0, Math.PI * 2); ctx.stroke(); }
  ctx.font = `700 22px ${SANS}`; ctx.fillText(label, 0, -22);
  ctx.font = `900 ${done ? 50 : 58}px ${SERIF}`; ctx.fillText(String(count), 0, done ? 24 : 34);
  if (done) { ctx.font = `800 20px ${SANS}`; spaced(ctx, '완성', 0, 52, 5, 'center'); }
  ctx.restore();
}

/** 수첩 전체 이미지 — 연대 도장판과 최근 영수증 여섯 장. */
export function drawBookImage(canvas: HTMLCanvasElement, input: { list: readonly CollectedReceipt[]; today: string }) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = IMAGE_SIZE.width; canvas.height = IMAGE_SIZE.height;
  drawBackground(ctx);
  ctx.textBaseline = 'alphabetic';
  const board = stampBoard(input.list, input.today);
  const stamped = board.filter(stamp => stamp.count > 0).length;
  const done = board.filter(stamp => stamp.done).length;

  ctx.fillStyle = 'rgba(28, 26, 22, .7)'; ctx.font = `800 26px ${SANS}`;
  spaced(ctx, 'AI LENS · 내 영수증 수첩', 540, 130, 6, 'center');
  ctx.fillStyle = INK; ctx.font = `800 92px ${SERIF}`; ctx.textAlign = 'center';
  ctx.fillText(`${input.list.length}장 모았어요`, 540, 250);
  ctx.fillStyle = '#4a3b0a'; ctx.font = `600 32px ${SANS}`;
  ctx.fillText(`연대 도장 ${stamped}/${board.length} · 완성 ${done}개 (${STAMP_COMPLETE}장을 모으면 완성)`, 540, 312);

  // 수첩 면
  const panel = { x: 60, y: 360, width: 960, height: 1330 };
  ctx.fillStyle = 'rgba(120, 80, 0, .35)'; ctx.beginPath(); ctx.roundRect(panel.x, panel.y + 10, panel.width, panel.height, 36); ctx.fill();
  ctx.fillStyle = NOTEBOOK; ctx.beginPath(); ctx.roundRect(panel.x, panel.y, panel.width, panel.height, 36); ctx.fill();

  // 도장판 — 한 줄에 4칸.
  const perRow = 4, cell = panel.width / perRow;
  board.forEach((stamp, index) => {
    const col = index % perRow, row = Math.floor(index / perRow);
    drawStamp(ctx, panel.x + cell * (col + 0.5), panel.y + 150 + row * 190, stamp.label, stamp.count, stamp.done, [-0.12, 0.07, -0.04][index % 3]);
  });
  const rows = Math.ceil(board.length / perRow);
  const cardsTop = panel.y + 150 + (rows - 1) * 190 + 130;

  // 최근 영수증 — 세 장씩 두 줄.
  ctx.fillStyle = INK; ctx.font = `800 32px ${SERIF}`; ctx.textAlign = 'left';
  ctx.fillText('최근 영수증', panel.x + 60, cardsTop);
  const recent = newestFirst(input.list).slice(0, 6);
  const cardWidth = 270, gap = 32, startX = panel.x + (panel.width - (cardWidth * 3 + gap * 2)) / 2, cardHeight = 360;
  recent.forEach((receipt, index) => {
    const x = startX + (index % 3) * (cardWidth + gap), y = cardsTop + 40 + Math.floor(index / 3) * (cardHeight + 34);
    ctx.save();
    ctx.translate(x + cardWidth / 2, y + cardHeight / 2); ctx.rotate([-0.025, 0.02, -0.012][index % 3]); ctx.translate(-(x + cardWidth / 2), -(y + cardHeight / 2));
    ctx.fillStyle = 'rgba(70, 48, 10, .2)'; paperPath(ctx, x, y + 6, cardWidth, y + cardHeight + 6, 30); ctx.fill();
    ctx.fillStyle = PAPER; paperPath(ctx, x, y, cardWidth, y + cardHeight, 30); ctx.fill();
    // 테이프
    ctx.fillStyle = index % 2 === 0 ? 'rgba(255, 216, 77, .85)' : 'rgba(147, 180, 245, .85)';
    ctx.save(); ctx.translate(x + cardWidth / 2, y); ctx.rotate(index % 2 === 0 ? -0.05 : 0.04); ctx.fillRect(-36, -14, 72, 28); ctx.restore();
    const { lines } = dayReceiptContent(receipt.date, receipt.headline ?? null, input.today);
    const numbers = lines.filter(line => !line.wide).slice(0, 2);
    ctx.fillStyle = SOFT; ctx.font = `500 20px ${MONO}`; ctx.textAlign = 'left';
    ctx.fillText(`No.${String(receipt.no).padStart(3, '0')}`, x + 24, y + 48);
    ctx.fillStyle = INK; ctx.font = `800 32px ${SERIF}`;
    ctx.fillText(receipt.date.replaceAll('-', '.'), x + 24, y + 92);
    dashedLine(ctx, x + 24, x + cardWidth - 24, y + 116);
    numbers.forEach((line, i) => {
      const ly = y + 160 + i * 52;
      ctx.fillStyle = '#3d3930'; ctx.font = `600 21px ${SANS}`; ctx.textAlign = 'left'; ctx.fillText(line.label, x + 24, ly);
      ctx.fillStyle = INK; ctx.font = `800 24px ${SANS}`; ctx.textAlign = 'right'; ctx.fillText(line.value, x + cardWidth - 24, ly + 28);
    });
    if (receipt.headline) {
      ctx.fillStyle = '#3d3930'; ctx.font = `700 20px ${SERIF}`; ctx.textAlign = 'left';
      wrap(ctx, receipt.headline, cardWidth - 48, 2).forEach((row, i) => ctx.fillText(row, x + 24, y + 290 + i * 28));
    }
    ctx.restore();
  });
  drawFooter(ctx, 'ailens.sedaily.ai/timemachine');
}

export const canvasBlob = (canvas: HTMLCanvasElement) => new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));

export type DeliverResult = 'shared' | 'saved' | 'cancelled';

/**
 * 이미지를 보낸다 — 휴대폰은 시스템 공유 창(카톡·인스타)으로, 안 되는 기기는 이미지로 저장한다. 공유 창을 닫으면 cancelled.
 * mode가 'save'면 늘 저장한다. 공유 창은 누른 순간에 열어야 해서(브라우저의 사용자 동작 제한) blob은 미리 만들어 두고 부른다.
 */
export async function deliverImage(blob: Blob, fileName: string, mode: 'share' | 'save', text: { title: string; text: string; url: string }): Promise<DeliverResult> {
  const file = new File([blob], fileName, { type: 'image/png' });
  if (mode === 'share' && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ ...text, files: [file] }); return 'shared'; }
    catch (error) { if ((error as DOMException).name === 'AbortError') return 'cancelled'; /* 공유 창을 못 열면 저장으로 이어 간다. */ }
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = fileName; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'saved';
}

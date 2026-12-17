import { afterEach, describe, expect, it, vi } from 'vitest';
import { IMAGE_SIZE, drawBookImage, drawReceiptImage } from './receiptImage';
import { addReceipt } from './receiptCollection';

// 테스트 환경에는 진짜 캔버스가 없으므로, 어떤 메서드를 불러도 받아 주는 가짜 컨텍스트로 '끝까지 그려지는가'(예외 없음, 호출 수)만 확인한다.
// 픽셀 모양은 브라우저에서 눈으로 본다.
function fakeContext() {
  const calls: string[] = [];
  const state: Record<string, unknown> = {};
  const ctx = new Proxy(state, {
    get(target, key: string) {
      if (key === 'measureText') return (text: string) => ({ width: [...text].length * 14 });
      if (key in target) return target[key];
      return () => { calls.push(key); };
    },
    set(target, key: string, value) { target[key] = value; return true; },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}
function fakeCanvas() {
  const { ctx, calls } = fakeContext();
  const canvas = { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
  return { canvas, calls };
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('이미지 그리기', () => {
  it('영수증 이미지가 1080x1920으로 끝까지 그려진다(도장 포함)', () => {
    vi.stubGlobal('document', { createElement: () => fakeCanvas().canvas });
    const { canvas, calls } = fakeCanvas();
    drawReceiptImage(canvas, { date: '2002-06-04', no: 5, today: '2026-12-17', headline: '월드컵 한국 폴란드 꺾고 첫 승' });
    expect([canvas.width, canvas.height]).toEqual([IMAGE_SIZE.width, IMAGE_SIZE.height]);
    expect(calls.filter(call => call === 'fillText').length).toBeGreaterThan(15);
    expect(calls).toContain('drawImage');
  });
  it('숫자 자료가 없는 날도 그려진다', () => {
    vi.stubGlobal('document', { createElement: () => fakeCanvas().canvas });
    const { canvas, calls } = fakeCanvas();
    drawReceiptImage(canvas, { date: '1950-01-01', no: 1, today: '2026-12-17' });
    expect(calls).toContain('fillText');
  });
  it('수첩 이미지가 도장판과 최근 영수증까지 그려진다', () => {
    let list = addReceipt([], '1990-05-04', '2026-12-17T00:00:00.000Z', '제목').list;
    for (const date of ['1991-01-01', '1992-01-01', '2002-06-04', '2008-09-15', '2018-02-09', '2020-03-11', '2021-01-01']) list = addReceipt(list, date, '2026-12-17T00:00:00.000Z').list;
    const { canvas, calls } = fakeCanvas();
    drawBookImage(canvas, { list, today: '2026-12-17' });
    expect([canvas.width, canvas.height]).toEqual([IMAGE_SIZE.width, IMAGE_SIZE.height]);
    expect(calls.filter(call => call === 'arc').length).toBeGreaterThan(10);
  });
  it('빈 수첩도 예외 없이 그려진다', () => {
    const { canvas } = fakeCanvas();
    expect(() => drawBookImage(canvas, { list: [], today: '2026-12-17' })).not.toThrow();
  });
});

import { BIRTHDAY_DATA } from '../data/birthdayData';
import { calculate, elapsedLabel, hundredMillionNow, manwon, number, times, WAGE_NOW } from './birthdayModel';

/** 영수증 한 줄. 값이 길면(그날 서울경제 제목) wide로 한 줄을 통째로 쓴다. */
export interface DayReceiptLine { label: string; value: string; detail?: string; wide?: boolean }

export interface DayReceiptContent { lines: DayReceiptLine[]; elapsed: string; sources: string[] }

/**
 * 어떤 날짜의 영수증 내용 — 그날 숫자만. 생일 영수증과 달리 나이·연금 줄은 없다.
 * 숫자는 번들 자료로 지금 계산하고, 그날 서울경제 제목만 발급할 때 받아 온 것(headline)을 쓴다. 자료가 없는 날의 줄은 만들지 않는다.
 */
export function dayReceiptContent(date: string, headline: string | null, today: string): DayReceiptContent {
  const result = calculate(date, BIRTHDAY_DATA, 'personal');
  const lines: DayReceiptLine[] = [];
  const sources: string[] = [];
  if (result.wage) {
    lines.push({ label: '최저시급', detail: `${number(result.wage, 1)}원 → ${number(WAGE_NOW)}원`, value: times(WAGE_NOW / result.wage) });
    sources.push('최저임금위원회');
  }
  if (result.cpi) {
    lines.push({ label: '그때 1억 원', detail: '지금 돈으로', value: manwon(hundredMillionNow(result.cpi)) });
    sources.push('한국은행 ECOS');
  }
  const event = BIRTHDAY_DATA.events.find(item => item.date === date);
  if (event) lines.push({ label: '그날의 사건', value: event.title, wide: true });
  if (headline) {
    lines.push({ label: '그날 서울경제', value: headline, wide: true });
    sources.push('빅카인즈');
  }
  return { lines, elapsed: elapsedLabel(date, today), sources };
}

/** 영수증에 찍는 발급일(KST) — 저장된 발급 시각이 있으면 그날, 없으면(예시·방금 뽑은 것) 오늘. */
export function issuedDate(issuedAt: string | undefined, today: string) {
  const time = issuedAt ? Date.parse(issuedAt) : NaN;
  if (Number.isNaN(time)) return today;
  return new Date(time + 9 * 3_600_000).toISOString().slice(0, 10);
}

/** 바코드 막대 하나 — x부터 w칸(px)만큼이 검정이다. */
export interface BarcodeBar { x: number; w: number }

/**
 * 영수증 아래 바코드 — 날짜 숫자에서 막대 굵기를 정해, 같은 날은 늘 같은 모양이다(진짜 바코드가 아니라 장식).
 * width는 한 주기의 너비(px)이고 그만큼을 되풀이해 채운다. 화면(CSS)과 이미지(캔버스)가 같은 모양을 쓰도록 여기서 한 번만 계산한다.
 */
export function barcodeBars(date: string): { bars: BarcodeBar[]; width: number } {
  const bars: BarcodeBar[] = [];
  let x = 0;
  const digits = [...date.replaceAll('-', '')];
  [...digits, ...[...digits].reverse()].forEach((char, index) => {
    const digit = Number(char);
    // 막대(검정)와 틈(흰색)을 번갈아 이어 붙인다. 네 번째 숫자마다 틈을 넓혀 묶음처럼 보이게 한다.
    const bar = 1 + (digit % 3), gap = 1 + ((digit * 7) % 2) + (index % 4 === 3 ? 2 : 0);
    bars.push({ x, w: bar });
    x += bar + gap;
  });
  return { bars, width: x };
}

/** barcodeBars를 CSS 배경으로 — 막대 사이에 빈 구간이 없게 검정·흰색 줄을 번갈아 이어 붙인다. */
export function barcodeBackground(date: string) {
  const { bars, width } = barcodeBars(date);
  const stops = bars.flatMap((bar, index) => {
    const end = bars[index + 1]?.x ?? width;
    return [`#111827 ${bar.x}px ${bar.x + bar.w}px`, `#fff ${bar.x + bar.w}px ${end}px`];
  });
  return `repeating-linear-gradient(90deg, ${stops.join(', ')})`;
}

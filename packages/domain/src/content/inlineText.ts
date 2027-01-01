// 레터 본문 한 줄(문단)의 인라인 서식 해석 — 웹·앱 공용(@ailens/domain). UI 비의존 순수 함수.
//
//  · 강조 ==굵게== · 마크다운 **굵게** / *기울임* — 기호가 그대로 보이지 않게 푼다.
//  · 따옴표로 묶인 말(“…” ‘…’ "…" '…')은 기호가 없어도 자동으로 굵게. 홑따옴표는 영어 아포스트로피와 겹치지 않게 글자·숫자 바로 옆에 붙은 경우를 빼고, 길이도 제한한다.
//  · 금액·퍼센트·배수(예: 1,500억 원 / 20% / 5배)는 굵게 — 한 번에 너무 많이 튀지 않게 문단당 앞 1곳까지만. 연도·날짜·면적·대수 같은 숫자는 그대로 둔다.
//  · "->" 화살표는 "→"로.
//  · 용어 하이라이트(용어집)는 splitByTerms 가 text 조각에서 따로 찾는다.

export type InlineSegment =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; text: string }
  | { kind: 'italic'; text: string }
  /** 금액·퍼센트 강조(문단당 1곳). 화면은 bold 와 같이 그린다. */
  | { kind: 'number'; text: string };

// 강조 표시의 짝. 발행 전 점검(pipelines/common/prepublish_check.py)이 같은 규칙을 쓴다 — 바꾸면 같이 바꾼다.
const HIGHLIGHT = String.raw`==(?=[^\s=])[^=\n]*[^\s=]==`;
const STRONG = String.raw`\*\*[^*\n]+\*\*`;
const MARK_SPLIT = new RegExp(`(${HIGHLIGHT}|${STRONG})`, 'g');
const isMarked = (part: string) => new RegExp(`^(?:${HIGHLIGHT}|${STRONG})$`).test(part);

/** 강조 기호만 떼고 글자는 그대로 둔다. 굵은 글씨를 쓸 수 없는 곳(탭 제목·검색 설명·대체 글·공유 카드·목록 카드)용. */
export function stripMarks(text: string): string {
  if (!text.includes('==') && !text.includes('**')) return text;
  const once = text.split(MARK_SPLIT).map((part) => (isMarked(part) ? part.slice(2, -2) : part)).join('');
  return once === text ? text : stripMarks(once);
}

/** 강조 표시(==…== · **…**)만 푼다. 따옴표·숫자는 건드리지 않아 대본·캡션·대화처럼 자동 강조가 없는 글에 쓴다. */
export function markSegments(text: string): { text: string; bold: boolean }[] {
  return text.split(MARK_SPLIT).filter(Boolean)
    .map((part) => (isMarked(part) ? { text: stripMarks(part), bold: true } : { text: part, bold: false }));
}

const INLINE_SPLIT =
  /(==(?=[^\s=])[^=\n]*[^\s=]==|\*\*[^*\n]+\*\*|\*[^*\s][^*\n]*\*|“[^”\n]+”|‘[^’\n]{1,40}’|"[^"\n]+"|(?<![\p{L}\p{N}])'[^'\n]{1,40}'(?![\p{L}\p{N}]))/gu;
/** 이보다 긴 인용은 굵게 하지 않는다. 그래도 짝은 맞춰 읽어야 닫는 따옴표와 다음 여는 따옴표 사이("이라며 ")가 인용으로 잡히지 않는다. */
const MAX_QUOTE = 62;
const QUOTED = /^(?:“[^”]+”|‘[^’]+’|"[^"]+"|'[^']+')$/u;
const NUMBER_SPLIT =
  /(\d[\d,.]*(?:\s?(?:조|억|만)(?:\s?\d[\d,.]*(?:억|만)?)?)?\s?원|\d[\d,.]*\s?(?:%p|%|배)(?![\p{L}]))/gu;
const MAX_NUMBER_EMPHASIS = 1;

export function inlineSegments(raw: string, opts: { numbers?: boolean } = {}): InlineSegment[] {
  const text = raw.replace(/\s*(?:-+|=)>\s*/g, ' → ');
  let used = 0;
  const out: InlineSegment[] = [];
  const plain = (part: string) => {
    if (!part) return;
    if (!opts.numbers || used >= MAX_NUMBER_EMPHASIS) {
      out.push({ kind: 'text', text: part });
      return;
    }
    part.split(NUMBER_SPLIT).forEach((seg, j) => {
      if (!seg) return;
      if (j % 2 === 1 && used < MAX_NUMBER_EMPHASIS) {
        used += 1;
        out.push({ kind: 'number', text: seg });
      } else out.push({ kind: 'text', text: seg });
    });
  };
  // 곧은 따옴표가 홀수면 어느 것이 여는 쪽인지 알 수 없어 자동 굵게를 하지 않는다.
  const unpaired = (text.match(/"/g)?.length ?? 0) % 2 === 1;
  for (const part of text.split(INLINE_SPLIT)) {
    if (isMarked(part)) out.push({ kind: 'bold', text: stripMarks(part) });
    else if (/^\*[^*]+\*$/.test(part)) out.push({ kind: 'italic', text: part.slice(1, -1) });
    else if (QUOTED.test(part) && part.length <= MAX_QUOTE && !(unpaired && part.startsWith('"'))) out.push({ kind: 'bold', text: stripMarks(part) });
    // 굵게 하지 않는 긴 인용 안에도 강조 표시가 있을 수 있다.
    else for (const seg of markSegments(part)) if (seg.bold) out.push({ kind: 'bold', text: seg.text }); else plain(seg.text);
  }
  return out;
}

export interface GlossaryTerm {
  term: string;
  explain: string;
}

export interface TermPiece {
  text: string;
  /** 용어집에 있는 말이면 그 설명. */
  explain?: string;
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 텍스트에서 용어집의 말을 찾아 조각으로 나눈다(긴 말 우선). 용어가 없으면 [{text}] 하나. 웹 wrapWithTerms 와 같은 규칙. */
export function splitByTerms(text: string, glossary: readonly GlossaryTerm[] | null | undefined): TermPiece[] {
  if (!glossary || glossary.length === 0 || !text) return [{ text }];
  const sorted = [...glossary].sort((a, b) => b.term.length - a.term.length);
  const pattern = new RegExp(sorted.map((t) => escapeRegex(t.term)).join('|'), 'g');
  const lookup = new Map(glossary.map((g) => [g.term, g.explain]));
  const out: TermPiece[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(text)) !== null) {
    if (m[0] === '') {
      pattern.lastIndex += 1;
      continue;
    }
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[0], explain: lookup.get(m[0]) ?? '' });
    last = m.index + m[0].length;
  }
  if (out.length === 0) return [{ text }];
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

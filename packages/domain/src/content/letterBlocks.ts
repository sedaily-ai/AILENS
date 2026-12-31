// 레터 본문 문단 배열 → 화면 블록. (웹·앱 공용 — @ailens/domain)
//
// 발행 파이프라인(letters 프롬프트)의 출력 형식은 바뀔 수 있으므로, 렌더러는 정해진 약속에만 기대지 않고 흔한 마크다운·변형을 읽을 수 있는 형태로 풀어낸다.
// 모르는 모양은 일반 문단으로 안전하게 처리한다(기호가 화면에 그대로 새지 않게).
//
// 인식하는 것: 소제목(# ~ ###### · ◾ · 한 줄 전체가 굵은 글씨), 불릿(- * •), 번호 목록(1. 1)), 인용(>), 구분선(--- *** ___),
// 빈 줄·빈 소제목(무시). 인라인 **굵게** / *기울임*은 렌더 단계(inline.tsx)가 처리한다.
// UI 프레임워크에 의존하지 않는 순수 함수라 노드 스크립트로 바로 시험할 수 있다(scripts/test-lens-blocks.mjs).

import { stripMarks } from './inlineText.js';

export type LetterBlock =
  | { type: 'lead'; text: string }
  | { type: 'sub'; no: number; head: string; question: string }
  | { type: 'p'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'quote'; text: string }
  | { type: 'hr' }
  | { type: 'box'; kind: BoxKind; head: string; question: string; children: LetterBlock[] }
  | { type: 'compare'; intro: string; a: { label: string; text: string }; b: { label: string; text: string }; outro: string };

/** 소제목 이름으로 알아보는 특별 칸(2026-10-06 새 레터 틀). 이 이름이 없는 옛 글은 예전 그대로 그려진다. */
export type BoxKind = 'takeaway' | 'note' | 'vote' | 'more';

const HR = /^(?:-{3,}|\*{3,}|_{3,})$/;
const HASH = /^#{1,6}\s*(.*)$/;
const SQUARE = /^◾\s*(.*)$/;
// 한 줄 전체가 굵은 글씨이고 짧으면 소제목으로 본다("**소제목**" / "**소제목:**").
const BOLD_LINE = /^\*\*([^*\n]{1,60}?)\*\*\s*:?$/;
const UL = /^[-*•]\s+(.*)$/;
const OL = /^\d{1,2}[.)]\s+(.*)$/;
const QUOTE = /^>\s?(.*)$/;

function splitHeading(text: string): { head: string; question: string } {
  const [head, ...rest] = text.split(/[:：]/);
  return { head: head.trim(), question: rest.join(':').trim() };
}

// 소제목 줄 뒤에 본문이 줄바꿈 없이 붙어 오는 발행분(2026-10-12~)을 소제목과 본문으로 나눈다.
// 프롬프트 골격이 "◾ 이모지 라벨: 질문형 소제목 본문"처럼 한 줄로 적혀 있어 모델이 그대로 붙여 쓰는 경우가 있다.
// 정상 소제목(라벨 40자 이하 + 질문 80자 이하, 내용 없는 칸 이름)은 건드리지 않는다.
// "한 가지만 기억한다면"·"에디터 노트" 칸은 소제목 뒤에 질문이 없으므로, 뒤에 붙은 것은 길이와 상관없이 본문이다.
const MERGED_BOX_NAME = /^(?:\p{Extended_Pictographic}\uFE0F?\s*)?(?:한\s*가지만\s*기억한다면|에디터\s*노트)\s*[:：]?\s+(?=\S)/u;
const MAX_LABEL = 40;
const MAX_QUESTION = 80;
const MAX_PLAIN_HEADING = 60;
const QUESTION_END_WITHIN = 60;

function splitMergedHeading(text: string): { heading: string; body: string } | null {
  const box = MERGED_BOX_NAME.exec(text);
  if (box) return { heading: box[0].replace(/[:：]?\s*$/, '').trim(), body: text.slice(box[0].length).trim() };
  const colon = text.search(/[:：]/);
  const label = colon >= 0 ? text.slice(0, colon).trim() : '';
  if (colon >= 0 && label.length <= MAX_LABEL && !label.includes('【')) {
    // "라벨: 질문? 본문" — 물음표까지를 질문으로 남기고, "라벨: 본문"이면 라벨만 소제목으로 쓴다.
    const rest = text.slice(colon + 1).trim();
    if (rest.length <= MAX_QUESTION) return null;
    const qm = rest.indexOf('?');
    if (qm >= 0 && qm < QUESTION_END_WITHIN) return { heading: `${label}: ${rest.slice(0, qm + 1)}`, body: rest.slice(qm + 1).trim() };
    return { heading: label, body: rest };
  }
  // 콜론 없이 "질문형 소제목? 본문".
  if (text.length <= MAX_PLAIN_HEADING) return null;
  const qm = text.indexOf('?');
  if (qm >= 0 && qm < QUESTION_END_WITHIN) return { heading: text.slice(0, qm + 1).trim(), body: text.slice(qm + 1).trim() };
  return null;
}

/** 소제목 줄이면 그 내용을, 아니면 null. 소제목 표식인데 내용이 비면 ''(= 무시 대상). */
function headingText(line: string): string | null {
  const h = HASH.exec(line) ?? SQUARE.exec(line);
  if (h) return h[1].trim();
  const b = BOLD_LINE.exec(line);
  if (b) return b[1].trim();
  return null;
}

/** 갈리는 전망 같은 좌우 비교 — 본문 한 문단 안에 "【A: 라벨】 … 【B: 라벨】 … 【/】 마무리"로 쓴다(2026-10-06). 표기가 어긋나면 일반 문단으로 둔다. */
const COMPARE = /^([\s\S]*?)【A[:：]\s*([^】]+)】([\s\S]*?)【B[:：]\s*([^】]+)】([\s\S]*?)(?:【\/】([\s\S]*))?$/;

function parseCompare(text: string): LetterBlock | null {
  const m = COMPARE.exec(text);
  if (!m) return null;
  const [, intro, aLabel, aText, bLabel, bText, outro] = m;
  if (!aText.trim() || !bText.trim()) return null;
  return {
    type: 'compare',
    intro: intro.trim(),
    a: { label: aLabel.trim(), text: aText.trim() },
    b: { label: bLabel.trim(), text: bText.trim() },
    outro: (outro ?? '').trim(),
  };
}

const BOX_KINDS: [RegExp, BoxKind][] = [
  [/한\s*가지만\s*기억/, 'takeaway'],
  [/에디터\s*노트/, 'note'],
  [/투표/, 'vote'],
  [/더\s*보기/, 'more'],
];

/** 이모지로 시작하는 라벨("📉 숫자 확인")이면 배지형 소제목이다. */
export const BADGE_HEAD = /^\p{Extended_Pictographic}/u;

/** 특별 칸 소제목 뒤에 이어지는 일반 블록(다음 소제목 전까지)을 칸 하나로 묶는다. */
function groupBoxes(blocks: LetterBlock[]): LetterBlock[] {
  const out: LetterBlock[] = [];
  for (let i = 0; i < blocks.length; i += 1) {
    const b = blocks[i];
    const kind = b.type === 'sub' ? BOX_KINDS.find(([re]) => re.test(b.head))?.[1] : undefined;
    if (b.type !== 'sub' || !kind) {
      out.push(b);
      continue;
    }
    const children: LetterBlock[] = [];
    let j = i + 1;
    while (j < blocks.length && blocks[j].type !== 'sub' && blocks[j].type !== 'hr') {
      children.push(blocks[j]);
      j += 1;
    }
    out.push({ type: 'box', kind, head: b.head, question: b.question, children });
    i = j - 1;
  }
  return out;
}

export function parseLetterBlocks(paragraphs: string[] | null | undefined, opts: { headline?: string } = {}): LetterBlock[] {
  const blocks: LetterBlock[] = [];
  let subNo = 0;
  const raw = (paragraphs ?? []).map((p) => (p ?? '').trim());

  for (let i = 0; i < raw.length; i += 1) {
    const line = raw[i];
    if (!line) continue;

    if (HR.test(line)) {
      blocks.push({ type: 'hr' });
      continue;
    }

    const ht = headingText(line);
    if (ht !== null) {
      if (!ht) continue; // 표식만 있고 내용이 없는 소제목은 건너뛴다.
      const merged = splitMergedHeading(ht);
      const headingLine = merged ? merged.heading : ht;
      const { head, question } = splitHeading(headingLine);
      blocks.push({ type: 'sub', no: subNo, head: head || headingLine, question });
      subNo += 1;
      if (merged?.body) blocks.push(parseCompare(merged.body) ?? { type: 'p', text: merged.body });
      continue;
    }

    // 목록 — 연속된 불릿/번호 문단(또는 여러 줄짜리 한 문단)을 한 목록으로 묶는다.
    const ulMatch = UL.exec(line.split('\n')[0]);
    const olMatch = OL.exec(line.split('\n')[0]);
    if (ulMatch || olMatch) {
      const kind = ulMatch ? 'ul' : 'ol';
      const re = ulMatch ? UL : OL;
      const items: string[] = [];
      let j = i;
      while (j < raw.length) {
        const cand = raw[j];
        if (!cand) break;
        const lines = cand.split('\n');
        if (!lines.every((l) => re.test(l.trim()))) break;
        for (const l of lines) items.push((re.exec(l.trim()) as RegExpExecArray)[1].trim());
        j += 1;
      }
      if (items.length > 0) {
        blocks.push({ type: kind, items });
        i = j - 1;
        continue;
      }
    }

    const q = QUOTE.exec(line);
    if (q) {
      // 연속된 인용 줄은 한 인용으로.
      const parts = [q[1].trim()];
      let j = i + 1;
      while (j < raw.length && QUOTE.test(raw[j])) {
        parts.push((QUOTE.exec(raw[j]) as RegExpExecArray)[1].trim());
        j += 1;
      }
      blocks.push({ type: 'quote', text: parts.filter(Boolean).join(' ') });
      i = j - 1;
      continue;
    }

    blocks.push(parseCompare(line) ?? { type: 'p', text: line });
  }

  // 첫 일반 문단은 도입(lead)이다. 첫 문단이 "부서 | 제목 + 부제" 한 줄로 나오는 발행분은 맨 위 제목과 겹치는 앞부분(부서명 접두어 + 제목)을 떼고 남는 부제만 도입으로 쓴다. 남는 게 없으면 그 문단은 숨긴다.
  const firstIdx = blocks.findIndex((b) => b.type === 'p');
  const firstBlock = blocks[0];
  if (firstIdx === 0 && firstBlock.type === 'p') {
    let t = firstBlock.text.replace(/^\s*(?:증권|증시|시그널|부동산|경제|금융|산업|정치|사회|국제|세계|문화|생활|스포츠|오피니언|IT|과학|건강|교육|환경|노동)\s*[|｜]\s*/, '');
    const h = stripMarks(opts.headline ?? '').replace(/^\s*(?:증권|증시|시그널|부동산|경제|금융|산업|정치|사회|국제|세계|문화|생활|스포츠|오피니언|IT|과학|건강|교육|환경|노동)\s*[|｜]\s*/, '').trim();
    const plain = stripMarks(t);
    if (h && plain.startsWith(h)) t = (t.startsWith(h) ? t : plain).slice(h.length).trim();
    if (!t) {
      blocks.shift();
      // 제목 반복 문단을 숨기면 그다음 첫 일반 문단이 도입이 된다.
      const next = blocks[0];
      if (next && next.type === 'p') blocks[0] = { type: 'lead', text: next.text };
    } else {
      blocks[0] = { type: 'lead', text: t };
    }
  }
  return groupBoxes(blocks);
}

/** 본문 투표 칸의 보기 문구를 뽑는다: "① 문구 ② 문구" 한 문단 또는 줄 단위. 끝에 붙은 출처 줄("-- 자료: …")과 번호 기호를 뗀다. */
export function parseVoteChoices(texts: string[]): string[] {
  return texts
    .flatMap((t) => t.split(/\n|\s+(?=[①-⑨])/))
    .map((t) => t.replace(/\s*[-–—]{1,3}\s*자료\s*[:：][\s\S]*$/, '').replace(/^[①-⑨]\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 9);
}

export interface LetterPoll { title: string; choices: string[] }

/** 투표 박스 → 질문과 보기. 보기가 3개 미만이면 null(투표를 그리지 않는다). 보기 순서가 서버의 번호(o1~o9)다. */
export function pollOf(block: LetterBlock): LetterPoll | null {
  if (block.type !== 'box' || block.kind !== 'vote') return null;
  let title = [block.head, block.question].filter(Boolean).join(' ');
  let choices = parseVoteChoices(block.children.flatMap((c) => (c.type === 'p' ? [c.text] : [])));
  // 질문과 보기가 소제목 한 줄에 붙어 온 글("투표: 질문 ① … ② … ③ …")은 ① 앞까지를 질문으로, 뒤를 보기로 나눈다.
  const mark = block.question.search(/[①-⑨]/);
  if (choices.length === 0 && mark >= 0) {
    choices = parseVoteChoices([block.question.slice(mark)]);
    title = [block.head, block.question.slice(0, mark).trim()].filter(Boolean).join(' ');
  }
  return choices.length >= 3 ? { title: stripMarks(title), choices: choices.map(stripMarks) } : null;
}

export function readMinutes(chars: number): number {
  return Math.max(1, Math.round(chars / 500));
}

export interface LensChapter {
  /** 본문 소제목에 붙는 앵커 id. */
  id: string;
  /** 목차에 보이는 짧은 이름 — "삼락열처리 매각: 무슨 일이…?"이면 콜론 앞 "삼락열처리 매각". */
  label: string;
  /** 전체 소제목 문구(툴팁·접근성용). */
  full: string;
}

export const chapterId = (n: number) => `lens-ch-${n}`;

/** 레터 본문의 소제목을 "구간"으로 뽑는다(챕터 내비게이션). 렌더러와 같은 parseLetterBlocks 를 써서 목차와 본문 소제목이 항상 일치한다. */
export function letterChapters(paragraphs?: string[] | null): LensChapter[] {
  return parseLetterBlocks(paragraphs).flatMap((b) =>
    b.type === 'sub'
      ? [{ id: chapterId(b.no), label: stripMarks(b.head), full: stripMarks(b.question ? `${b.head}: ${b.question}` : b.head) }]
      : [],
  );
}

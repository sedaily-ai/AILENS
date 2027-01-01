// 지면 기사 하나에 대한 '네 가지 시선' 순수 로직. 1단계는 생성 없이 기사 문장에서 뽑는다(비용 0) —
// 분석가는 수치가 든 문장, 이야기꾼은 사람이 나오는 문장, 실용주의자는 생활에 닿는 변화가 든 문장, 공감러는 가장 짧고 읽기 쉬운 문장을 고른다.
// 만든 문장이 아니라 기사에 있는 문장이므로 사실과 어긋날 수 없다. 근거 낱말에는 표시(marks)를 단다.
import { EDITOR_FIT, isHollow } from './editorRules';

export type LensId = 'mincheol' | 'haeun' | 'junseo' | 'soyul';
export const LENS_ORDER: LensId[] = ['mincheol', 'haeun', 'junseo', 'soyul'];

export interface LensTake { id: LensId; label: string; text: string; marks: string[] }

const NUMBER = /\d[\d,.]*\s?(?:%|퍼센트|조|억|만|천|원|달러|배|포인트|bp|명|건|곳|개월|년만)/gu;
const PEOPLE = /(?:사람|시민|가족|청년|노동자|노동|아이|어린이|환자|학생|대학생|주민|고령|여성|일자리|소비자|자영업|직장인|부모)/gu;
const PRACTICAL = /(?:시행|도입|지원|면제|인상|인하|한도|혜택|신청|수수료|세금|금리|철회|확대|폐지|개편|환급|할인)/gu;
const MAX = 110;

const found = (re: RegExp, s: string) => [...new Set([...s.matchAll(new RegExp(re.source, re.flags))].map((m) => m[0].replace(/\s/g, '')))];
const clip = (s: string) => (s.length > MAX ? `${s.slice(0, MAX - 1).trimEnd()}…` : s);

/** 문장에서 표시할 낱말을 찾는 식. 낱말의 뒷부분만 칠하지 않게 앞에 붙은 한글까지 넓힌다('신청' → '이의신청', '월세' → '전월세'). */
export const markPattern = (marks: string[]) =>
  new RegExp(`(${marks.map((m) => (/^[가-힣]/.test(m) ? '[가-힣]*' : '') + [...m].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s?')).join('|')})`, 'g');

interface Rule { label: string; score: (s: string) => { score: number; marks: string[] } }
const RULES: Record<LensId, Rule> = {
  mincheol: { label: '숫자로 보면', score: (s) => { const m = found(NUMBER, s); return { score: m.length, marks: m.slice(0, 3) }; } },
  haeun: { label: '사람의 이야기로', score: (s) => { const m = found(PEOPLE, s); return { score: m.length, marks: m.slice(0, 2) }; } },
  junseo: { label: '내게 오는 변화', score: (s) => { const m = found(PRACTICAL, s); return { score: m.length, marks: m.slice(0, 2) }; } },
  // 공감러는 낱말이 아니라 길이로 고른다 — 12자 이상 중 가장 짧은 문장이 가장 읽기 쉽다.
  soyul: { label: '쉬운 한 줄로', score: (s) => ({ score: s.length >= 12 ? 1000 - s.length : 0, marks: [] }) },
};

/** 기사 문장 후보에서 시선마다 한 문장. 가능하면 서로 다른 문장을 쓰고, 문장이 모자라면 겹쳐 쓴다. 후보가 없으면 제목을 쓴다. */
export function takesOf(headline: string, sentences: string[], shown: string[] = []): LensTake[] {
  const norm = (s: string) => s.replace(/[\s"“”'‘’]/g, '');
  const seen = [headline, ...shown].map(norm).filter(Boolean);
  // 지면에 이미 보이는 부제·제목과 같은 문장은 시선이 아니라 중복이라 뺀다(전부 빠지면 원래 후보를 쓴다).
  const all = [...new Set(sentences.map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s.length >= 8))];
  const fresh = all.filter((s) => { const n = norm(s); return !seen.some((v) => v.includes(n) || n.includes(v)); });
  const pool = fresh.length ? fresh : all;
  if (pool.length === 0) pool.push(headline.trim());
  const used = new Set<string>();
  const out: LensTake[] = [];
  for (const id of LENS_ORDER) {
    const ranked = pool.map((s, order) => ({ s, order, ...RULES[id].score(s) })).sort((a, b) => b.score - a.score || a.order - b.order);
    const best = ranked.find((r) => r.score > 0 && !used.has(r.s)) ?? ranked.find((r) => !used.has(r.s)) ?? ranked[0];
    used.add(best.s);
    out.push({ id, label: RULES[id].label, text: clip(best.s), marks: best.score > 0 ? best.marks.filter((m) => clip(best.s).includes(m)) : [] });
  }
  return out;
}

export interface DayItem { key: string; headline: string; sentences: string[]; /** 오늘 기사가 아니라 지난 기사. 오늘 기사에 맞는 문장이 없을 때만 쓴다. */ past?: boolean }
export interface DayTake extends LensTake { key: string; source: string }

// ── 오늘 지면 취향 분류 — 에디터 4명이 오늘 지면의 모든 문장에서 각자의 취향대로 고른다(문장 단위 점수, 생성 없음) ──
//  분석가: 숫자와 앞날(수치·전망) / 이야기꾼: 사람의 목소리(인용·당사자) / 실용주의자: 제도와 절차(정책·발표) / 공감러: 생활 접점의 쉬운 문장
const OUTLOOK = /(?:전망|예상|예정|목표|추정|내년|올해보다|하반기|상반기|이르면|것으로 보인|할 것으로|늘어날|줄어들|커질)/gu;
const QUOTE = /(?:[“”"][^“”"]{4,}[“”"]|말했|밝혔|강조했|토로했|호소했|주장했|설명했|전했)/gu;
const POLICY = /(?:시행|도입|정책|제도|법안|개정|지원금?|면제|한도|신청|접수|철회|폐지|확대|개편|환급|규제|허용|금지|부과)/gu;
const DATED = /\d{1,2}(?:월|일)부터|\d{4}년부터|다음 달부터|내년부터/gu;
const LIFE = /(?:휴대폰|휴대전화|월급|물가|생활|가계|월세|전세|대출|교통|건강|병원|진료|요금|자동차|차량|고장|할인|여행|보험료|연금|아이|학교|출근|장바구니|주택|집값)/gu;
const JARGON = /(?:PBR|PER|ETF|밸류업|스프레드|bp|파생|공시|지수|채권|금리차|증거금|유동성|컨센서스|벤치마크|D램|반도체|증시|주식|영업이익|실적|상승률|전망치)/gu;
const count = (re: RegExp, s: string) => [...s.matchAll(new RegExp(re.source, re.flags))].length;
const hit = (re: RegExp, s: string) => found(re, s);

interface DayRule { label: string; hint: string; score: (s: string) => { score: number; marks: string[] } }
const DAY_RULES: Record<LensId, DayRule> = {
  mincheol: { label: '숫자와 앞날', hint: '숫자로 보면', score: (s) => { const n = hit(NUMBER, s), o = hit(OUTLOOK, s); return { score: n.length * 2 + o.length * 2 - count(QUOTE, s) * 2, marks: [...n.slice(0, 2), ...o.slice(0, 1)] }; } },
  haeun: { label: '사람의 목소리', hint: '이렇게 말합니다', score: (s) => { const q = hit(QUOTE, s), p = hit(PEOPLE, s); return { score: q.length * 3 + p.length, marks: [] }; } },
  junseo: { label: '달라지는 제도', hint: '달라지는 것', score: (s) => { const p = hit(POLICY, s), d = hit(DATED, s); return { score: p.length ? p.length * 2 + d.length * 3 - count(QUOTE, s) * 2 : 0, marks: [...d.slice(0, 1), ...p.slice(0, 2)] }; } },
  soyul: { label: '생활 속 쉬운 말', hint: '쉽게 말하면', score: (s) => { const l = hit(LIFE, s); if (l.length === 0) return { score: 0, marks: [] }; return { score: l.length * 2 + (s.length <= 55 ? 2 : 0) - count(JARGON, s) * 3 - count(QUOTE, s) * 2, marks: l.slice(0, 2) }; } },
};

/** 혼자 읽혀도 뜻이 통하는 완결 문장(16~100자, 문장 끝이 닫힘, 말줄임 없음). 따옴표 안 문장은 문장 끝 따옴표를 허용한다. */
const isWhole = (s: string) => s.length >= 16 && s.length <= 100 && /[다요][.”"]*$/.test(s) && !/…/.test(s);
/** 앞 문장에 기대는 중간 문장 — 접속 부사로 시작하거나("앞서", "한편"…), 주어가 '도'로 앞 문장을 받는 경우("모녀 측도"),
 * 지시어로 시작하는 경우("이는", "이 같은"). 혼자 읽으면 맥락이 끊기므로 3줄 요약 후보에서 뺀다(2026-12-21 라이브 점검). */
const DANGLING = /^(?:앞서|이어|이어서|또|또한|이에|이에 따라|이와 함께|이와 관련해|한편|다만|그러나|하지만|그러면서|그래서|따라서|반면|아울러|특히|게다가|이는|이 같은|이같은|이 구간|예를 들어|이번|그는|그녀는|그간|당시|이후|이 밖에|이밖에)[\s,]|^\S+\s?측도\s/;
const standsAlone = (s: string) => !DANGLING.test(s);

function dayPoolOf(items: DayItem[]) {
  return items.flatMap((it) => {
    const own = [...new Set(it.sentences.map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s.length >= 8))];
    const whole = own.filter(isWhole);
    const alone = whole.filter(standsAlone);
    return (alone.length ? alone : whole.length ? whole : own).map((s) => ({ key: it.key, s, source: it.headline }));
  });
}

/** 한 에디터의 취향에 맞는 문장 목록(점수>0만, 점수순). 서로 다른 기사를 먼저 채우고 모자라면 같은 기사의 다른 문장으로 채운다. */
export function dayListOf(items: DayItem[], id: LensId, n = 5): DayTake[] {
  const pool = dayPoolOf(items);
  const ranked = pool.map((p, order) => ({ ...p, order, ...DAY_RULES[id].score(p.s) })).filter((r) => r.score > 0).sort((a, b) => b.score - a.score || a.order - b.order);
  const picked: typeof ranked = [];
  const keys = new Set<string>();
  for (const r of ranked) { if (picked.length >= n) break; if (!keys.has(r.key)) { picked.push(r); keys.add(r.key); } }
  for (const r of ranked) { if (picked.length >= n) break; if (!picked.includes(r)) picked.push(r); }
  return picked.map((r) => { const text = clip(r.s); return { id, key: r.key, source: r.source, label: DAY_RULES[id].label, text, marks: r.marks.filter((m) => text.includes(m)) }; });
}

/** 3줄 요약용 문장 — 자르지 않고 문장 끝(~다/~요)까지 그대로 쓴다. 끝 마침표만 뗀다. */
export function wholeLine(s: string): string {
  return s.split(/(?<=[다요])\.\s+/)[0].replace(/\.$/, '');
}

const CLAUSE_MAX = 38;
/** 3줄 요약용 짧은 문장 — 첫 문장만 쓰고, 길면 쉼표 앞에서 끊거나 낱말 경계에서 줄인다. */
export function shortLine(s: string): string {
  const first = s.split(/(?<=[다요])\.\s+/)[0].replace(/\.$/, '');
  if (first.length <= CLAUSE_MAX) return first;
  const head = first.slice(0, CLAUSE_MAX);
  const comma = Math.max(head.lastIndexOf(','), head.lastIndexOf('，'));
  if (comma >= 14) return head.slice(0, comma);
  const sp = head.lastIndexOf(' ');
  return `${head.slice(0, sp > 14 ? sp : CLAUSE_MAX).trimEnd()}…`;
}

// ── 에디터 톡에서 보일 문장 ──
/** 카드의 대표 문장 길이(한글 한 글자를 1로 친 폭). 카드 폭에서 세 줄을 넘지 않는다. */
const CARD_MAX = 46;
const LINE_MAX = 100;
// 고르는 순서: 오늘의 짧은 문장 → 오늘 쓴 기사의 다른 문장 → 지난 기사 → (대표 문장만) 세 줄이 넘는 문장.
const REUSED = 30, PAST = 40, LONG = 55;
const widthOf = (s: string) => [...s].reduce((sum, ch) => sum + (/[가-힣]/.test(ch) ? 1 : 0.5), 0);
/** 카드에서 세 줄 안에 다 들어오는 문장. */
export const fitsCard = (s: string) => widthOf(s) <= CARD_MAX;
/** 혼자 읽으면 누구 이야기인지 알 수 없는 말. 앞 문장을 받는 말, 성만 쓴 직함("조 회장"), 이름 없는 관계자다. */
const NAMELESS = new RegExp([
  '이들', '양사', '양측', '양국', '양쪽', '각사', '해당', '본인', '당사자', '전자[는가의]', '후자', '이날', '이곳', '이번', '이는', '이를', '이와', '이에', '여기',
  '이 [가-힣]', '그 [가-힣]', '그[는가의]\\s', '그녀', '[두세네] [가-힣]', '회사[는가]?\\s', '사측', '신제품', '같은 (?:기간|날)', '다른 ', '이런', '그런', '이렇', '이처럼', '문제는', '합산', '이미', '이후', '모회사', '\\d+위',
  '[가-힣] (?:부?회장|부?사장|대표|변호사|의원|장관|차관|총리|대통령|교수|원장|위원장|이사장|행장|총재|본부장|연구원|감독|씨|시장|지사|청장|실장|센터장|후보자?|최고경영자)',
].map((w) => `(?:^|[\\s“"'‘(])${w}`).join('|') + '|관계자');
/** 제목에 나온 이름(회사·사람·대상)이 문장에도 있는지. 문장 첫머리에 있으면 2, 뒤에 있으면 1, 없으면 0. */
function namesSubject(text: string, headline: string): number {
  // 조사가 붙은 낱말은 끝 글자를 떼고 견준다.
  const at = (headline.match(/[가-힣A-Za-z][가-힣A-Za-z0-9&]+/g) ?? [])
    .map((w) => { const i = text.indexOf(w); return i < 0 && w.length >= 4 ? text.indexOf(w.slice(0, -1)) : i; })
    .filter((i) => i >= 0);
  return !at.length ? 0 : Math.min(...at) <= 14 ? 2 : 1;
}
const quotesClosed = (s: string) => (s.match(/"/g) ?? []).length % 2 === 0 && s.split('“').length === s.split('”').length;

interface Line { key: string; source: string; text: string; named: number; past: boolean }
/** 제목의 이름이 없어도 무엇에 관한 말인지 첫머리에서 밝히는 문장. */
const hasSubject = (s: string) => /^.{2,16}[은는이가] /.test(s);
type Choice = Line & { score: number; marks: string[] };

/** 에디터마다 한 줄씩, 기사가 서로 겹치지 않으면서 전체 점수가 가장 높은 나눔을 찾는다. 줄 수가 점수보다 먼저다. */
function shareOut(lists: Choice[][]): (Choice | undefined)[] {
  let best: (Choice | undefined)[] = [];
  let top = -1;
  const walk = (at: number, taken: (Choice | undefined)[], sum: number) => {
    if (at === lists.length) { if (sum > top) { top = sum; best = taken; } return; }
    for (const c of lists[at]) if (!taken.some((t) => t?.key === c.key)) walk(at + 1, [...taken, c], sum + 100 + c.score);
    walk(at + 1, [...taken, undefined], sum);
  };
  walk(0, [], 0);
  return best;
}

/** 에디터마다 문장 n개. 자기소개에 맞고 알맹이가 있는 문장만 고르며, 한 기사는 한 에디터만 쓴다. 모두 기사에 있는 문장 그대로다.
 * 첫 문장(카드의 대표 문장)은 세 줄 안에 들어오는 것을 먼저 고른다. 맞는 문장이 모자라면 채우지 않고 있는 만큼만 돌려준다. */
export function dayTripletsOf(items: DayItem[], n = 3): Record<LensId, DayTake[]> {
  const out: Record<LensId, DayTake[]> = { mincheol: [], haeun: [], junseo: [], soyul: [] };
  const pool: Line[] = items.flatMap(({ key, headline, sentences, past = false }) => sentences
    .flatMap((s) => s.trim().split(/(?<=[다요]\.["”]?)\s+/))
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => isWhole(s) && standsAlone(s) && quotesClosed(s) && !NAMELESS.test(s))
    .map((s) => wholeLine(s))
    .filter((s) => s.length <= LINE_MAX && !isHollow(s))
    .map((text) => ({ key, source: headline, text, named: namesSubject(text, headline), past })));
  // 하은의 문장은 말한 사람이 문장 안에 있으므로 제목의 이름이 없어도 뜻이 통한다.
  const ranked = LENS_ORDER.map((id) => pool
    .map((line): Choice => { const fit = EDITOR_FIT[id](line.text); return { ...line, ...fit, score: fit.score && (fit.score + line.named * 2) }; })
    .filter((c) => c.score > 0 && (c.named > 0 || id === 'haeun' || hasSubject(c.text)))
    .map((c) => (c.past ? { ...c, score: c.score - PAST } : c))
    .sort((a, b) => b.score - a.score || a.text.length - b.text.length));
  const owner = new Map<string, LensId>();
  const used = new Set<string>();

  for (let round = 0; round < n; round++) {
    const lists = LENS_ORDER.map((id, i) => {
      if (round > 0 && !out[id].length) return [];
      const open = ranked[i].filter((c) => !used.has(c.text) && (owner.get(c.key) ?? id) === id)
        .map((c) => (round === 0 && !fitsCard(c.text) ? { ...c, score: c.score - LONG } : c)).sort((a, b) => b.score - a.score);
      // 기사마다 가장 좋은 문장 하나만 견준다. 이미 쓴 기사는 새 기사가 없을 때만 다시 쓴다.
      const perArticle = open.filter((c, at) => open.findIndex((o) => o.key === c.key) === at);
      const fresh = perArticle.filter((c) => !owner.has(c.key));
      return [...fresh.slice(0, 10), ...perArticle.filter((c) => owner.has(c.key)).map((c) => ({ ...c, score: c.score - REUSED }))];
    });
    shareOut(lists).forEach((pick, i) => {
      if (!pick) return;
      const id = LENS_ORDER[i];
      const { key, source, text, marks } = pick;
      out[id].push({ id, key, source, text, marks: marks.filter((m) => text.includes(m)), label: DAY_RULES[id].label });
      used.add(text);
      owner.set(key, id);
    });
  }
  return out;
}

/** 홈 톱기사의 첫 문장을 제목 아래로 옮긴다. 문장이 잘리거나 본문이 비면 기존 조판을 유지한다. */
export function splitPaperLead(paragraphs: string[]) {
  const [first = '', ...rest] = paragraphs;
  const lead = first.match(/^.+?[다요]\.(?=\s|$)/)?.[0];
  if (!lead || !isWhole(lead) || !standsAlone(lead)) return null;
  const tail = first.slice(lead.length).trim();
  if (!tail && !rest.length) return null;
  return { lead, body: tail ? [tail, ...rest] : rest };
}

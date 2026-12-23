// 지면 기사 하나에 대한 '네 가지 시선' 순수 로직. 1단계는 생성 없이 기사 문장에서 뽑는다(비용 0) —
// 분석가는 수치가 든 문장, 이야기꾼은 사람이 나오는 문장, 실용주의자는 생활에 닿는 변화가 든 문장, 공감러는 가장 짧고 읽기 쉬운 문장을 고른다.
// 만든 문장이 아니라 기사에 있는 문장이므로 사실과 어긋날 수 없다. 근거 낱말에는 표시(marks)를 단다.
export type LensId = 'mincheol' | 'haeun' | 'junseo' | 'soyul';
export const LENS_ORDER: LensId[] = ['mincheol', 'haeun', 'junseo', 'soyul'];

export interface LensTake { id: LensId; label: string; text: string; marks: string[] }

const NUMBER = /\d[\d,.]*\s?(?:%|퍼센트|조|억|만|천|원|달러|배|포인트|bp|명|건|곳|개월|년만)/gu;
const PEOPLE = /(?:사람|시민|가족|청년|노동자|노동|아이|어린이|환자|학생|대학생|주민|고령|여성|일자리|소비자|자영업|직장인|부모)/gu;
const PRACTICAL = /(?:시행|도입|지원|면제|인상|인하|한도|혜택|신청|수수료|세금|금리|철회|확대|폐지|개편|환급|할인)/gu;
const MAX = 110;

const found = (re: RegExp, s: string) => [...new Set([...s.matchAll(new RegExp(re.source, re.flags))].map((m) => m[0].replace(/\s/g, '')))];
const clip = (s: string) => (s.length > MAX ? `${s.slice(0, MAX - 1).trimEnd()}…` : s);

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

export interface DayItem { key: string; headline: string; sentences: string[] }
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

/** 오늘 지면 띠 — 에디터마다 한 줄. 같은 문장·가능하면 같은 기사가 겹치지 않게 하고, 취향에 맞는 문장이 없으면 빈 칸(text '')으로 둔다. */
export function dayTakesOf(items: DayItem[]): DayTake[] {
  if (dayPoolOf(items).length === 0) return [];
  const usedS = new Set<string>(), usedK = new Set<string>();
  return LENS_ORDER.map((id) => {
    const list = dayListOf(items, id, 20);
    const pick = list.find((t) => !usedS.has(t.text) && !usedK.has(t.key)) ?? list.find((t) => !usedS.has(t.text));
    if (!pick) return { id, key: '', source: '', label: DAY_RULES[id].label, text: '', marks: [] };
    usedS.add(pick.text); usedK.add(pick.key);
    return pick;
  });
}

const FULL_MAX = 64;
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

// 홈에 이미 내려온 레터 본문은 문단 단위다. 점수를 매기기 전에 문장으로 나눠
// 강조한 낱말과 링크에 표시되는 문장이 일치하게 한다.
export function dayTripletsOf(items: DayItem[], n = 3): Record<LensId, DayTake[]> {
  const out: Record<LensId, DayTake[]> = { mincheol: [], haeun: [], junseo: [], soyul: [] };
  if (n < 1) return out;
  const pool = items.flatMap(({ key, headline, sentences }) => {
    const lines = sentences.flatMap((s) => s.trim().split(/(?<=[다요]\.["”]?)\s+/))
      .map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => isWhole(s) && standsAlone(s));
    if (headline.trim() && !headline.includes('…')) lines.push(headline.trim());
    return lines.map((s) => ({ key, source: headline, text: wholeLine(s) }));
  });
  const used = new Set<string>();
  const articles = new Set<string>();
  const ranked = LENS_ORDER.map((id) => {
    const choices = pool.map((line) => ({ ...line, ...DAY_RULES[id].score(line.text) }))
      .filter((line) => line.score > 0)
      .sort((a, b) => Number(a.text.length > FULL_MAX) - Number(b.text.length > FULL_MAX) || b.score - a.score);
    return { id, choices };
  }).sort((a, b) => a.choices.length - b.choices.length);

  // 후보가 적은 에디터부터 한 줄씩 배분한 뒤 두 번째, 세 번째 줄을 고른다.
  for (let round = 0; round < n; round++) {
    for (const { id, choices } of ranked) {
      const fresh = choices.filter((t) => !used.has(t.text));
      const pick = fresh.find((t) => t.text.length <= FULL_MAX && !articles.has(t.key))
        ?? fresh.find((t) => !out[id].some((prev) => prev.key === t.key))
        ?? fresh[0];
      if (!pick) continue;
      const { key, source, text, marks } = pick;
      out[id].push({ id, key, source, text, marks, label: DAY_RULES[id].label });
      used.add(text);
      articles.add(key);
    }
    // 새벽 등 기사가 적을 때도 같은 날짜의 다른 원문을 먼저 보여 준다.
    if (round === 0) {
      for (const id of LENS_ORDER) {
        if (out[id].length) continue;
        const fresh = pool.filter((t) => !used.has(t.text)).sort((a, b) => a.text.length - b.text.length);
        const pick = fresh.find((t) => !articles.has(t.key)) ?? fresh[0];
        if (!pick) break;
        out[id].push({ ...pick, id, marks: [], label: '지면 한 줄' });
        used.add(pick.text);
        articles.add(pick.key);
      }
    }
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

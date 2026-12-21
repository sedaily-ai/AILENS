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

/** 오늘 지면 전체에서 시선마다 한 줄 — 모든 기사의 문장을 한 풀에 모아 시선별로 가장 맞는 문장을 고른다(서로 다른 기사에서 나오도록 가능하면 기사도 겹치지 않게). */
export function dayTakesOf(items: DayItem[]): DayTake[] {
  const pool = items.flatMap((it) => {
    const own = [...new Set(it.sentences.map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s.length >= 8))];
    // 혼자 읽혀도 뜻이 통하는 완결 문장만 — 따옴표·말줄임·너무 긴/짧은 문장은 뺀다(전부 빠지면 원래 후보).
    const whole = own.filter((s) => s.length >= 16 && s.length <= 90 && /[다요]\.?$/.test(s) && !/[…“”"]/.test(s));
    return (whole.length ? whole : own).map((s) => ({ key: it.key, s, source: it.headline }));
  });
  if (pool.length === 0) return [];
  const usedSentence = new Set<string>();
  const usedKey = new Set<string>();
  const out: DayTake[] = [];
  for (const id of LENS_ORDER) {
    const ranked = pool.map((p, order) => ({ ...p, order, ...RULES[id].score(p.s) })).sort((a, b) => b.score - a.score || a.order - b.order);
    const best = ranked.find((r) => r.score > 0 && !usedSentence.has(r.s) && !usedKey.has(r.key))
      ?? ranked.find((r) => r.score > 0 && !usedSentence.has(r.s))
      ?? ranked.find((r) => !usedSentence.has(r.s) && !usedKey.has(r.key))
      ?? ranked.find((r) => !usedSentence.has(r.s))
      ?? ranked[0];
    usedSentence.add(best.s); usedKey.add(best.key);
    const text = clip(best.s);
    out.push({ id, key: best.key, source: best.source, label: RULES[id].label, text, marks: best.score > 0 ? best.marks.filter((m) => text.includes(m)) : [] });
  }
  return out;
}

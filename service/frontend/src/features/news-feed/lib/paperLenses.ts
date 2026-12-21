// 홈 지면의 '네 가지 시선' 순수 로직 — 같은 날 지면의 기사 중에서 대표 에디터 4명이 각자 눈여겨볼 기사를 하나씩 고른다.
// 규칙 기반 시안이다(생성 비용 없음). 점수는 제목·부제의 단서 낱말로만 매기고, 4명이 같은 기사를 고르지 않게 겹침을 피한다.
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';

export type LensId = 'mincheol' | 'haeun' | 'junseo' | 'soyul';
export interface LensPick { id: LensId; article: CmsLens; reason: string }

const NUMBER = /\d[\d,.]*\s?(?:%|퍼센트|조|억|만|천|원|달러|배|포인트|bp|명|건|곳|개월|년만)/gu;
const PEOPLE = /(?:사람|시민|가족|청년|노동|노동자|아이|어린이|환자|학생|주민|고령|여성|일자리|소비자|자영업|직장인|부모|대학생)/u;
const PRACTICAL = /(?:시행|도입|지원|면제|인상|인하|한도|혜택|신청|수수료|세금|금리|철회|확대|폐지|개편|환급|할인)/u;
const TREND = /(?:AI|앱|서비스|플랫폼|게임|스마트|구독|콘텐츠|출시|스타트업|로봇|SNS|유튜브|테크|신제품|공개)/u;

interface Rule { score: (a: CmsLens) => { score: number; hit: string | null }; reason: (hit: string | null) => string; fallback: string }

const text = (a: CmsLens) => `${a.headline} ${a.context ?? ''}`;
const cat = (a: CmsLens) => `${a.category ?? ''}`;
function wordRule(re: RegExp, bonus: RegExp): Rule['score'] {
  return (a) => {
    // 점수는 제목·부제 모두에서 찾지만, 화면에 근거로 내보이는 낱말은 제목에 있는 것만 쓴다(제목과 동떨어진 낱말이 근거로 뜨지 않게).
    const inHead = a.headline.match(re);
    const inBody = inHead ?? (a.context ?? '').match(re);
    const score = inBody ? (inHead ? 3 : 1) + (bonus.test(cat(a)) ? 1 : 0) : 0;
    return { score, hit: inHead ? inHead[0] : null };
  };
}

const RULES: Record<LensId, Rule> = {
  mincheol: {
    score: (a) => {
      const all = text(a).match(NUMBER) ?? [];
      const distinct = [...new Set(all.map((s) => s.replace(/\s/g, '')))];
      const inHead = a.headline.match(NUMBER)?.[0]?.replace(/\s/g, '') ?? null;
      return { score: distinct.length * 2 + (inHead ? 2 : 0) + (/증권|금융|경제|증시/u.test(cat(a)) ? 1 : 0), hit: inHead ?? distinct[0] ?? null };
    },
    reason: (hit) => (hit ? `숫자로 보면 · ${hit}` : '핵심 수치로 읽기 좋은 기사'),
    fallback: '핵심 수치로 읽기 좋은 기사',
  },
  haeun: { score: wordRule(PEOPLE, /사회|문화|국제/u), reason: (hit) => (hit ? `‘${hit}’의 이야기로 읽으면` : '사람의 이야기로 읽으면'), fallback: '사람의 이야기로 읽으면' },
  junseo: { score: wordRule(PRACTICAL, /금융|부동산|경제/u), reason: (hit) => (hit ? `내게 오는 변화 · ${hit}` : '실생활에 바로 닿는 기사'), fallback: '실생활에 바로 닿는 기사' },
  soyul: { score: wordRule(TREND, /산업|테크|IT|문화/u), reason: (hit) => (hit ? `요즘 · ${hit}` : '가볍게 시작하기 좋은 기사'), fallback: '가볍게 시작하기 좋은 기사' },
};

export const LENS_ORDER: LensId[] = ['mincheol', 'haeun', 'junseo', 'soyul'];

/** 같은 날 기사에서 시선마다 기사 하나씩. 기사가 4건 미만이면 있는 만큼만 돌려준다. 같은 기사를 두 시선이 고르지 않는다. */
export function pickLenses(pool: CmsLens[]): LensPick[] {
  const seen = new Set<string>();
  const articles = pool.filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)));
  if (articles.length < 2) return [];
  const pairs = LENS_ORDER.flatMap((id) => articles.map((article, order) => ({ id, article, order, ...RULES[id].score(article) })))
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order);
  const taken = new Map<LensId, { article: CmsLens; hit: string | null }>();
  const used = new Set<string>();
  for (const p of pairs) {
    if (taken.has(p.id) || used.has(p.article.id)) continue;
    taken.set(p.id, { article: p.article, hit: p.hit });
    used.add(p.article.id);
  }
  // 단서가 없어 고르지 못한 시선은 아직 안 쓴 기사를 지면 순서대로 받는다.
  const rest = articles.filter((a) => !used.has(a.id));
  for (const id of LENS_ORDER) {
    if (taken.has(id) || rest.length === 0) continue;
    const article = rest.shift()!;
    taken.set(id, { article, hit: null });
  }
  return LENS_ORDER.flatMap((id) => {
    const t = taken.get(id);
    return t ? [{ id, article: t.article, reason: RULES[id].reason(t.hit) }] : [];
  });
}

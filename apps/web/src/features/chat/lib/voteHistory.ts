// 홈 투표 대화(질문 2개와 답, 통계 그림)를 채팅 기록으로 되살린다. 주소(?m=&g=&sm=&sg=&n=)에 실려 온 값이 재료다.
import { GLANCES, MOMENTS, resultTitle } from '@ailens/domain';
import { DEMO_REPLIES, type DemoReply } from '../data/demoReplies';
import type { ReportDoc } from './report';

export type Chart = { kind: 'moments' | 'glances'; labels: string[]; values: number[]; active: number; total: number };
export type Info = { pct: number; caption: string; chart?: Chart };
export type Msg = { id: number; role: 'user' | 'ai'; text: string; reply?: DemoReply; info?: Info; report?: ReportDoc };

export type VoteSeed = {
  momentId: string;
  glanceId: string;
  /** MOMENTS·GLANCES 순서의 전체 비율(%) — 없으면 그림 없이 말풍선만 되살린다. */
  sm: number[] | null;
  sg: number[] | null;
  /** sm·sg 가 없을 때 쓰는 고른 항목의 비율. */
  pm: number | null;
  pg: number | null;
  n: number | null;
};

/** 되살린 기록이 쓰는 메시지 id 개수 — 이후 대화는 이 번호부터 시작한다. */
export const VOTE_HISTORY_IDS = 7;

export function parseVoteSeed(params: URLSearchParams): VoteSeed | null {
  const m = MOMENTS.find((x) => x.id === params.get('m'));
  const g = GLANCES.find((x) => x.id === params.get('g'));
  if (!m || !g) return null;
  const num = (k: string) => {
    const v = Number(params.get(k));
    return params.get(k) !== null && Number.isFinite(v) ? v : null;
  };
  const list = (k: string) => {
    const arr = (params.get(k) ?? '').split(',').map(Number);
    return arr.length === 4 && arr.every(Number.isFinite) ? arr : null;
  };
  return { momentId: m.id, glanceId: g.id, sm: list('sm'), sg: list('sg'), pm: num('pm'), pg: num('pg'), n: num('n') };
}

export function buildVoteHistory(seed: VoteSeed): Msg[] {
  const mi = MOMENTS.findIndex((x) => x.id === seed.momentId);
  const gi = GLANCES.findIndex((x) => x.id === seed.glanceId);
  const m = MOMENTS[mi];
  const g = GLANCES[gi];
  const pm = seed.sm ? seed.sm[mi] : seed.pm;
  const pg = seed.sg ? seed.sg[gi] : seed.pg;
  const n = seed.n;
  return [
    { id: 0, role: 'ai', text: '뉴스는 보통 언제 보세요? 하루에서 가장 가까운 때를 골라 주세요.' },
    { id: 1, role: 'user', text: m.tag },
    ...(pm !== null && pm !== undefined && n !== null
      ? [{
          id: 2,
          role: 'ai' as const,
          text: '',
          info: {
            pct: pm,
            caption: `${n}명 중 이 시간에 뉴스를 봐요`,
            chart: seed.sm ? { kind: 'moments' as const, labels: MOMENTS.map((x) => x.short), values: seed.sm, active: mi, total: n } : undefined,
          },
        }]
      : []),
    { id: 3, role: 'ai', text: `${m.short} 시간이군요. 그때는 무엇부터 눈에 들어와요?` },
    { id: 4, role: 'user', text: g.label },
    ...(pg !== null && pg !== undefined && n !== null
      ? [{
          id: 5,
          role: 'ai' as const,
          text: '',
          info: {
            pct: pg,
            caption: `${n}명 중 같은 형태를 골라요`,
            chart: seed.sg ? { kind: 'glances' as const, labels: GLANCES.map((x) => x.label), values: seed.sg, active: gi, total: n } : undefined,
          },
        }]
      : []),
    {
      id: 6,
      role: 'ai',
      text: `${g.hook} '${resultTitle(m, g)}'로 기억해 둘게요. 이제 궁금한 걸 편하게 물어보세요.`,
      reply: { text: '', chips: DEMO_REPLIES.intro.chips },
    },
  ];
}

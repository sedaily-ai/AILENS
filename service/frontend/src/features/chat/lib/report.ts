// 모아 둔 근거 기사로 보고서 초안 구조를 만든다. 백엔드 연결 전 시안이라 문장은 고정 틀이며 실제 기사·수치가 아니다.
import type { DemoEvidence } from '../data/demoReplies';

export type ReportLine = { text: string; /** 근거 기사 번호(1부터). 비어 있으면 근거 없는 문장이다. */ refs: number[]; /** 인용한 기사에서 문장의 수치를 찾지 못했다(백엔드 숫자 검증). */ unverified?: boolean };
export type ReportDoc = { title: string; sections: { heading: string; lines: ReportLine[] }[]; sources: DemoEvidence[] };

export const evidenceKey = (e: DemoEvidence) => `${e.title}|${e.date}`;

export function buildReport(saved: DemoEvidence[]): ReportDoc {
  const cite = (i: number) => [i + 1];
  return {
    title: '최근 시장 흐름 점검 보고서(초안)',
    sections: [
      {
        heading: '1. 현황',
        lines: saved.map((e, i) => ({ text: `${e.title.replace(/[「」]/g, '')} 보도에 따르면 ${e.note}.`, refs: cite(i) })),
      },
      {
        heading: '2. 시사점',
        lines: [
          { text: '여러 보도를 함께 보면 같은 시기에 금리와 환율, 증시 변수가 겹쳐 나타난 것으로 정리된다.', refs: saved.slice(0, 2).map((_, i) => i + 1) },
          { text: '향후 방향에 대한 판단은 추가 근거가 필요하다.', refs: [] },
        ],
      },
    ],
    sources: saved,
  };
}

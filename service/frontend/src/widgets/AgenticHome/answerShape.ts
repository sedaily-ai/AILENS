// LLM을 부르기 전의 0원 기준선: 검색된 서울경제 기사의 제목·핵심 줄을 그대로 조합해 답한다.
// 새 사실을 만들지 않고 모든 문장을 기사 카드에 연결한다. 이 기준선보다 품질이 높아질 때만 LLM·벡터 검색을 붙인다.
import type { StoryCard } from './storyShape';

export interface GroundedCitation {
  id: string;
  title: string;
  href: string;
  sourceUrl: string | null;
  date: string;
}

export interface GroundedFact {
  text: string;
  citationId: string;
}

export interface GroundedAnswer {
  mode: 'extractive';
  summary: string;
  facts: GroundedFact[];
  citations: GroundedCitation[];
  asOf: string;
}

/** 검색 결과만 사용한다. 최신 브리핑은 제목, 특정 질문은 질문형 문구가 아닌 첫 핵심 줄을 우선한다. */
export function buildExtractiveAnswer(stories: StoryCard[], isLatest: boolean, asOf = new Date().toISOString()): GroundedAnswer {
  const citations = stories.map((s, i) => ({
    id: `S${i + 1}`,
    title: s.headline,
    href: s.href,
    sourceUrl: s.sourceUrl,
    date: s.date,
  }));
  const facts = stories.map((s, i) => ({
    text: isLatest ? s.headline : (s.points.find((p) => !/[?？]|라고요/.test(p)) || s.points[0] || s.headline),
    citationId: citations[i].id,
  }));
  const summary = stories.length === 0
    ? '서울경제 기사에서 이 질문에 맞는 근거를 찾지 못했어요.'
    : isLatest
      ? `지금 확인할 서울경제 주요 소식 ${stories.length}건이에요.`
      : `질문과 관련된 서울경제 기사 ${stories.length}건에서 핵심을 찾았어요.`;
  return { mode: 'extractive', summary, facts, citations, asOf };
}

// 새 홈 대화 입구(2026-12-01 시안): 질문과 겹치는 서울경제 기사를 찾아 돌려준다. 글을 지어내지 않는 검색 단계이며,
// 근거를 달아 문장으로 답하는 단계(LLM)는 다음에 이 라우트 뒤에 붙인다.
import { fetchLensPosts } from '@/shared/lib/api/cmsPostsApi';
import { buildExtractiveAnswer } from '@/widgets/AgenticHome/answerShape';
import { agentOf } from '@/widgets/AgenticHome/agents';
import { classifyQuestion } from '@/widgets/AgenticHome/intentPolicy';
import { rankStories } from '@/widgets/AgenticHome/storyShape';

const MAX_Q = 200;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = (url.searchParams.get('q') ?? '').trim().slice(0, MAX_Q);
  if (!q) return Response.json({ error: 'q is required' }, { status: 400 });
  const agent = agentOf(url.searchParams.get('agent'));
  const decision = classifyQuestion(q);
  if (decision.action !== 'answer') {
    const answer = {
      mode: 'extractive' as const,
      summary: decision.message ?? '질문을 조금 더 확인할게요.',
      facts: [],
      citations: [],
      asOf: new Date().toISOString(),
    };
    return Response.json({ q, action: decision.action, agent: decision.agent ?? agent.id, isLatest: false, answer, stories: [] });
  }
  const posts = await fetchLensPosts(100);
  const { stories, isLatest } = rankStories(posts, q, 3, agent.categories);
  const answer = buildExtractiveAnswer(stories, isLatest);
  return Response.json({ q, action: stories.length ? 'answer' : 'abstain', agent: agent.id, isLatest, answer, stories });
}

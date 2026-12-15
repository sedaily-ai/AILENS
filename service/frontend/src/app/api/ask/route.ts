// 새 홈 대화 입구(2026-12-01 M0): 서울경제 기사에서 답과 근거를 그대로 추출한다. LLM 호출 없음.
// POST는 직전 기사 ID를 받아 "이 뉴스", "그 회사", "그때"를 현재 세션 안에서 이어간다. GET은 평가·호환용.
import { fetchLensPosts } from '@/shared/lib/api/cmsPostsApi';
import { buildExtractiveAnswer } from '@/widgets/AgenticHome/answerShape';
import { agentOf } from '@/widgets/AgenticHome/agents';
import { classifyQuestion, contextMode } from '@/widgets/AgenticHome/intentPolicy';
import { rankStories, toStoryCards } from '@/widgets/AgenticHome/storyShape';

const MAX_Q = 200;
const MAX_STORY_ID = 300;

interface AskInput {
  q: string;
  agent: string | null;
  contextStoryId: string | null;
}

function emptyAnswer(summary: string) {
  return { mode: 'extractive' as const, summary, facts: [], citations: [], asOf: new Date().toISOString() };
}

async function answer(input: AskInput) {
  const q = input.q.trim().slice(0, MAX_Q);
  if (!q) return Response.json({ error: 'q is required' }, { status: 400 });
  const agent = agentOf(input.agent);
  const decision = classifyQuestion(q);
  if (decision.action === 'memory_confirm' && /이\s*(?:회사|사안)/u.test(q) && !input.contextStoryId) {
    return Response.json({
      q, action: 'clarify', agent: agent.id, isLatest: false,
      answer: emptyAnswer('어느 회사나 이야기를 지켜볼지 먼저 알려 주세요.'), stories: [],
    });
  }
  if (decision.action !== 'answer') {
    return Response.json({
      q, action: decision.action, agent: decision.agent ?? agent.id, isLatest: false,
      answer: emptyAnswer(decision.message ?? '질문을 조금 더 확인할게요.'), stories: [],
    });
  }

  const mode = contextMode(q);
  if (mode && !input.contextStoryId) {
    return Response.json({
      q, action: 'clarify', agent: agent.id, isLatest: false,
      answer: emptyAnswer('어느 기사나 이야기를 이어서 말씀하시는지 먼저 알려 주세요.'), stories: [],
    });
  }

  const posts = await fetchLensPosts(100);
  const current = input.contextStoryId ? posts.find((p) => p.id === input.contextStoryId) : null;
  if (mode && !current) {
    return Response.json({
      q, action: 'clarify', agent: agent.id, isLatest: false,
      answer: emptyAnswer('앞에서 보던 기사를 현재 목록에서 찾지 못했어요. 기사 제목을 다시 알려 주세요.'), stories: [],
    });
  }

  let stories;
  let isLatest = false;
  if (mode === 'direct' && current) {
    stories = toStoryCards([current], 1);
  } else {
    // 관련 흐름은 직전 기사의 제목·배경을 검색어에 더한다. 현재 기사를 반드시 정답으로 고정하지 않고 관련 기사를 함께 찾는다.
    const expanded = mode === 'related' && current ? `${q} ${current.headline} ${current.context}` : q;
    const ranked = rankStories(posts, expanded, 3, agent.categories);
    stories = ranked.stories;
    isLatest = ranked.isLatest;
  }
  const grounded = buildExtractiveAnswer(stories, isLatest);
  return Response.json({ q, action: stories.length ? 'answer' : 'abstain', agent: agent.id, isLatest, answer: grounded, stories });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  return answer({
    q: url.searchParams.get('q') ?? '',
    agent: url.searchParams.get('agent'),
    contextStoryId: (url.searchParams.get('contextStoryId') ?? '').slice(0, MAX_STORY_ID) || null,
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'invalid json' }, { status: 400 });
  }
  if (!body || typeof body !== 'object') return Response.json({ error: 'invalid body' }, { status: 400 });
  const value = body as Record<string, unknown>;
  if (typeof value.q !== 'string') return Response.json({ error: 'q is required' }, { status: 400 });
  return answer({
    q: value.q,
    agent: typeof value.agent === 'string' ? value.agent : null,
    contextStoryId: typeof value.contextStoryId === 'string' ? value.contextStoryId.slice(0, MAX_STORY_ID) : null,
  });
}

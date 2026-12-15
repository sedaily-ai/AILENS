'use client';
'use client';

// 새 홈 — AI 대화 서비스의 첫 화면 (리뉴얼 브랜치 feat/lens-agentic-renewal, 2026-12-01 시안).
// 카테고리 메뉴 대신 대화가 중심이다: 빈 화면에는 처음 온 사람이 던질 질문(네 종류)을 보여 주고, 질문하면
// 서울경제 기사를 찾아 다섯 겹 카드로 답한다. 지금 답은 검색 단계(글을 지어내지 않음)이고, 문장 답변은 다음 단계다.
import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { UserMenu } from '@/features/auth';
import { AGENTS, DEFAULT_AGENT, agentOf, type AgentId } from './agents';
import type { AskAction } from './intentPolicy';
import { StoryLayers } from './StoryLayers';
import type { GroundedAnswer } from './answerShape';
import type { StoryCard } from './storyShape';

type Msg =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'ai'; agent: AgentId; action: AskAction; answer: GroundedAnswer; stories: StoryCard[] }
  | { id: number; role: 'ai-pending' };

type FeedbackValue = 'helpful' | 'unhelpful';
type FeedbackReason = 'irrelevant' | 'insufficient' | 'difficult' | 'source';
const FEEDBACK_KEY = 'lens.agentic-feedback-v1';
const FEEDBACK_REASONS: Array<[FeedbackReason, string]> = [
  ['irrelevant', '관련 없는 기사'], ['insufficient', '답이 부족함'], ['difficult', '이해하기 어려움'], ['source', '출처 문제'],
];

const STARTERS = [
  { kind: '오늘 파악', q: '오늘 꼭 알아야 할 뉴스 3가지만 알려줘' },
  { kind: '쉽게 이해', q: '' }, // 오늘 기사 한 건으로 채운다
  { kind: '맥락', q: '이 이야기는 어떻게 이어져 왔어?' },
  { kind: '나에게', q: '내가 챙길 소식만 골라서 알려줘' },
];

const AGENT_KEY = 'lens.agent';
const AGENT_EVENT = 'lens-agent-change';
function subscribeAgent(cb: () => void) {
  window.addEventListener(AGENT_EVENT, cb);
  window.addEventListener('storage', cb);
  return () => { window.removeEventListener(AGENT_EVENT, cb); window.removeEventListener('storage', cb); };
}
function readAgent(): AgentId {
  return agentOf(window.localStorage.getItem(AGENT_KEY)).id;
}

export function ChatHome({ lead }: { lead: StoryCard | null }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Record<number, { value: FeedbackValue; reason?: FeedbackReason }>>({});
  const bottom = useRef<HTMLDivElement>(null);
  const lastStoryId = useRef<string | null>(null);
  const nextId = useRef(1);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs]);
  // 고른 에디터는 이 기기에 기억한다(로그인 계정에 저장하는 에디터 팔로우는 다음 단계). 서버 렌더에서는 기본 에디터.
  const agentId = useSyncExternalStore(subscribeAgent, readAgent, () => DEFAULT_AGENT);
  const agent = agentOf(agentId);
  function pickAgent(id: AgentId) {
    window.localStorage.setItem(AGENT_KEY, id);
    window.dispatchEvent(new Event(AGENT_EVENT));
  }
  function recordFeedback(message: Extract<Msg, { role: 'ai' }>, value: FeedbackValue, reason?: FeedbackReason) {
    setFeedback((old) => ({ ...old, [message.id]: { value, reason } }));
    // 질문 원문은 저장하지 않는다. 이 시안은 기기 안에 최근 100건만 보관하며 계정·서버 전송은 다음 단계다.
    try {
      const raw = JSON.parse(window.localStorage.getItem(FEEDBACK_KEY) ?? '[]') as unknown;
      const events = Array.isArray(raw) ? raw : [];
      events.push({ at: new Date().toISOString(), agent: message.agent, action: message.action, resultCount: message.stories.length, value, reason });
      window.localStorage.setItem(FEEDBACK_KEY, JSON.stringify(events.slice(-100)));
    } catch {
      // 저장 공간·손상 오류가 대화를 막으면 안 된다. 화면 상태만 남긴다.
    }
  }

  const starters = STARTERS.map((s) => (s.kind === '쉽게 이해' ? { ...s, q: lead ? `${lead.headline} 쉽게 설명해줘` : '오늘 기사 하나를 쉽게 설명해줘' } : s));

  async function ask(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    setQ('');
    setBusy(true);
    const uid = nextId.current++;
    const pid = nextId.current++;
    setMsgs((m) => [...m, { id: uid, role: 'user', text: question }, { id: pid, role: 'ai-pending' }]);
    try {
      const res = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: question, agent: agent.id, contextStoryId: lastStoryId.current }),
      });
      if (!res.ok) throw new Error(`ask ${res.status}`);
      const data = (await res.json()) as { action: AskAction; agent: AgentId; answer: GroundedAnswer; stories: StoryCard[] };
      if (data.action === 'agent' && data.agent !== agent.id) pickAgent(data.agent);
      if (data.stories[0]) lastStoryId.current = data.stories[0].id;
      setMsgs((m) => m.map((x) => (x.id === pid ? { id: pid, role: 'ai', agent: data.agent ?? agent.id, action: data.action, answer: data.answer, stories: data.stories } : x)));
    } catch {
      const answer: GroundedAnswer = {
        mode: 'extractive',
        summary: '지금은 답을 가져오지 못했어요. 잠시 뒤에 다시 물어봐 주세요.',
        facts: [],
        citations: [],
        asOf: new Date().toISOString(),
      };
      setMsgs((m) => m.map((x) => (x.id === pid ? { id: pid, role: 'ai', agent: agent.id, action: 'abstain', answer, stories: [] } : x)));
    } finally {
      setBusy(false);
    }
  }

  const empty = msgs.length === 0;

  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <header className="mx-auto flex w-full max-w-[760px] items-center justify-between px-5 py-4">
        <Link href="/" className="text-[20px] font-bold tracking-tight text-gray-900">lens</Link>
        <nav className="flex items-center gap-4 text-[14px] font-semibold text-gray-700">
          <Link href="/my-lens">내 관심사</Link>
          <UserMenu />
        </nav>
      </header>

      <main className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-40">
        {empty ? (
          <section className="pt-10 sm:pt-20">
            <p className="text-[13px] font-semibold text-[#2f5fcf]">뉴스 + 세상의 이야기</p>
            <h1 className="mt-1 text-[32px] font-bold leading-tight text-gray-900">무엇이 궁금하세요?</h1>
            <p className="mt-2 text-[16px] text-gray-600">서울경제 기사와 데이터로 찾아 드려요. 아래에서 함께 읽을 에디터를 고를 수 있어요.</p>
            <p className="mt-3 flex items-center gap-2 text-[14px] text-gray-700">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={agent.img} alt="" className="h-8 w-8 rounded-full object-cover" />
              <span><b>{agent.name}</b> · {agent.greeting}</span>
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {starters.map((s) => (
                <button key={s.kind} type="button" onClick={() => ask(s.q)} className="rounded-xl border border-gray-200 p-4 text-left hover:border-[#2f5fcf]">
                  <span className="text-[13px] font-semibold text-[#2f5fcf]">{s.kind}</span>
                  <span className="mt-1 block text-[16px] leading-snug text-gray-900">{s.q}</span>
                </button>
              ))}
            </div>
            <p className="mt-6 text-[13px] text-gray-500">지금은 서울경제 기사에서 핵심 문장을 그대로 찾아 출처와 함께 답해요. 새로운 문장을 만드는 AI 답변은 정확도 평가 뒤에 붙입니다.</p>
          </section>
        ) : (
          <ol className="space-y-6 pt-6">
            {msgs.map((m) => (
              <li key={m.id}>
                {m.role === 'user' && (
                  <div className="flex justify-end"><p className="max-w-[85%] rounded-2xl rounded-br-md bg-[#2f5fcf] px-4 py-3 text-[16px] text-white">{m.text}</p></div>
                )}
                {m.role === 'ai-pending' && <p className="text-[14px] text-gray-500" aria-live="polite">서울경제 기사에서 찾는 중…</p>}
                {m.role === 'ai' && (
                  <div className="flex gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={agentOf(m.agent).img} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-gray-500">{agentOf(m.agent).name} · {agentOf(m.agent).role}</p>
                      <p className="mt-0.5 text-[16px] text-gray-900">{agentOf(m.agent).greeting} {m.answer.summary}</p>
                      {m.answer.facts.length > 0 && (
                        <ul className="mt-3 space-y-2">
                          {m.answer.facts.map((fact) => {
                            const source = m.answer.citations.find((c) => c.id === fact.citationId);
                            return (
                              <li key={`${fact.citationId}-${fact.text}`} className="text-[15px] leading-relaxed text-gray-800">
                                {fact.text}{' '}
                                {source && <Link href={source.href} className="font-semibold text-[#2f5fcf]">[{fact.citationId}]</Link>}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      {m.answer.citations.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2" aria-label="답변 근거">
                          {m.answer.citations.map((c) => (
                            <Link key={c.id} href={c.href} className="rounded-full bg-[#f3f6fd] px-3 py-1.5 text-[12px] text-[#2f5fcf]">
                              {c.id} · {c.title}
                            </Link>
                          ))}
                        </div>
                      )}
                      <p className="mt-2 text-[12px] text-gray-400">서울경제 기사에서 그대로 추린 답 · AI 생성 없음</p>
                      <div className="mt-3 space-y-3">{m.stories.map((s) => <StoryLayers key={`${m.id}-${s.id}`} story={s} startLayer={agentOf(m.agent).firstLayer} />)}</div>
                      {m.stories[0] && (
                        <div className="mt-3 flex flex-wrap gap-2" aria-label="이어 묻기">
                          <button type="button" onClick={() => ask(`"${m.stories[0].headline}" 왜 중요한지 알려줘`)} className="rounded-full border border-gray-300 px-3 py-1.5 text-[13px] text-gray-700">왜 중요한가</button>
                          <button type="button" onClick={() => ask(`"${m.stories[0].headline}" 이전 흐름도 보여줘`)} className="rounded-full border border-gray-300 px-3 py-1.5 text-[13px] text-gray-700">이전 흐름</button>
                          <button type="button" onClick={() => ask(`"${m.stories[0].headline}" 관련 회사를 계속 지켜봐 줘`)} className="rounded-full border border-gray-300 px-3 py-1.5 text-[13px] text-gray-700">계속 지켜보기</button>
                        </div>
                      )}
                      <div className="mt-4 border-t border-gray-100 pt-3">
                        <p className="text-[12px] text-gray-500">이 답변이 도움이 됐나요?</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button type="button" aria-pressed={feedback[m.id]?.value === 'helpful'} onClick={() => recordFeedback(m, 'helpful')} className={`rounded-full border px-3 py-1.5 text-[13px] ${feedback[m.id]?.value === 'helpful' ? 'border-[#2f5fcf] bg-[#f3f6fd] text-[#2f5fcf]' : 'border-gray-300 text-gray-700'}`}>도움됐어요</button>
                          <button type="button" aria-pressed={feedback[m.id]?.value === 'unhelpful'} onClick={() => recordFeedback(m, 'unhelpful')} className={`rounded-full border px-3 py-1.5 text-[13px] ${feedback[m.id]?.value === 'unhelpful' ? 'border-[#2f5fcf] bg-[#f3f6fd] text-[#2f5fcf]' : 'border-gray-300 text-gray-700'}`}>아쉬워요</button>
                        </div>
                        {feedback[m.id]?.value === 'unhelpful' && (
                          <div className="mt-2 flex flex-wrap gap-2" aria-label="아쉬운 이유">
                            {FEEDBACK_REASONS.map(([reason, label]) => (
                              <button key={reason} type="button" aria-pressed={feedback[m.id]?.reason === reason} onClick={() => recordFeedback(m, 'unhelpful', reason)} className={`rounded-full px-3 py-1 text-[12px] ${feedback[m.id]?.reason === reason ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-600'}`}>{label}</button>
                            ))}
                          </div>
                        )}
                        {feedback[m.id] && <p className="mt-2 text-[12px] text-gray-500">의견을 이 기기에 저장했어요.</p>}
                      </div>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
        <div ref={bottom} />
      </main>

      <form
        onSubmit={(e) => { e.preventDefault(); void ask(q); }}
        className="fixed inset-x-0 bottom-0 bg-gradient-to-t from-white via-white to-white/0 px-5 pb-5 pt-8"
      >
        <div className="mx-auto mb-2 flex max-w-[760px] items-center gap-2 overflow-x-auto" role="radiogroup" aria-label="함께 읽을 에디터">
          <span className="shrink-0 text-[13px] text-gray-500">함께 읽기</span>
          {AGENTS.map((a) => (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={agentId === a.id}
              onClick={() => pickAgent(a.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border py-1 pl-1 pr-3 text-[13px] font-semibold ${agentId === a.id ? 'border-[#2f5fcf] bg-[#f3f6fd] text-[#2f5fcf]' : 'border-gray-200 bg-white text-gray-700'}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.img} alt="" className="h-6 w-6 rounded-full object-cover" />
              {a.name} <span className="font-normal text-gray-500">{a.role}</span>
            </button>
          ))}
        </div>
        <div className="mx-auto flex max-w-[760px] items-end gap-2 rounded-2xl border border-gray-300 bg-white p-2 shadow-[0_4px_20px_rgba(0,0,0,0.06)] focus-within:border-[#2f5fcf]">
          <textarea
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void ask(q); } }}
            rows={1}
            placeholder="예: 요즘 반도체 수출은 왜 늘었어?"
            aria-label="질문 입력"
            className="max-h-32 min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2.5 text-[16px] outline-none"
          />
          <button type="submit" disabled={busy || !q.trim()} className="shrink-0 rounded-xl bg-[#2f5fcf] px-5 py-2.5 text-[16px] font-semibold text-white disabled:bg-gray-300">물어보기</button>
        </div>
      </form>
    </div>
  );
}

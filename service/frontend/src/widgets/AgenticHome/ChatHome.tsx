'use client';

// 새 홈 — AI 대화 서비스의 첫 화면 (리뉴얼 브랜치 feat/lens-agentic-renewal, 2026-12-01 시안).
// 카테고리 메뉴 대신 대화가 중심이다: 빈 화면에는 처음 온 사람이 던질 질문(네 종류)을 보여 주고, 질문하면
// 서울경제 기사를 찾아 다섯 겹 카드로 답한다. 지금 답은 검색 단계(글을 지어내지 않음)이고, 문장 답변은 다음 단계다.
import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { UserMenu } from '@/features/auth';
import { AGENTS, DEFAULT_AGENT, agentOf, type AgentId } from './agents';
import { StoryLayers } from './StoryLayers';
import type { StoryCard } from './storyShape';

type Msg =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'ai'; agent: AgentId; text: string; stories: StoryCard[] }
  | { id: number; role: 'ai-pending' };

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
  const bottom = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs]);
  // 고른 에디터는 이 기기에 기억한다(로그인 계정에 저장하는 에디터 팔로우는 다음 단계). 서버 렌더에서는 기본 에디터.
  const agentId = useSyncExternalStore(subscribeAgent, readAgent, () => DEFAULT_AGENT);
  const agent = agentOf(agentId);
  function pickAgent(id: AgentId) {
    window.localStorage.setItem(AGENT_KEY, id);
    window.dispatchEvent(new Event(AGENT_EVENT));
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
      const res = await fetch(`/api/ask?q=${encodeURIComponent(question)}&agent=${agent.id}`);
      const data = (await res.json()) as { isLatest: boolean; stories: StoryCard[] };
      const text2 = data.stories.length === 0
        ? '서울경제 기사에서 이 질문에 맞는 글을 찾지 못했어요. 다른 말로 물어봐 주세요.'
        : data.isLatest ? '오늘의 서울경제 소식이에요.' : `관련 기사 ${data.stories.length}건을 찾았어요. 겹을 눌러 더 열어 보세요.`;
      setMsgs((m) => m.map((x) => (x.id === pid ? { id: pid, role: 'ai', agent: agent.id, text: text2, stories: data.stories } : x)));
    } catch {
      setMsgs((m) => m.map((x) => (x.id === pid ? { id: pid, role: 'ai', agent: agent.id, text: '지금은 답을 가져오지 못했어요. 잠시 뒤에 다시 물어봐 주세요.', stories: [] } : x)));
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
            <p className="mt-6 text-[13px] text-gray-500">시안: 지금은 질문과 맞는 서울경제 기사를 찾아 보여 드려요. 문장으로 풀어 주는 답은 준비 중이에요.</p>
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
                      <p className="mt-0.5 text-[16px] text-gray-900">{agentOf(m.agent).greeting} {m.text}</p>
                      <div className="mt-3 space-y-3">{m.stories.map((s) => <StoryLayers key={`${m.id}-${s.id}`} story={s} startLayer={agentOf(m.agent).firstLayer} />)}</div>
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

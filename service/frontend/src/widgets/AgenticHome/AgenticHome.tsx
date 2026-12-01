'use client';

// 새 홈 — "뉴스 + 세상의 이야기" (리뉴얼 브랜치 feat/lens-agentic-renewal, 2026-12-01 시안).
// 1) 물어보는 입구: 지금은 서울경제 기사 검색으로 이어진다(근거 있는 대화 답변은 다음 단계).
// 2) 오늘의 이야기: 기사 한 건을 뉴스·맥락·데이터·이야기·나에게 다섯 겹으로 연다.
//    뉴스·맥락·이야기는 실제 기사 데이터이고, 데이터(공시·통계)와 나에게(알림)는 연결 준비 중이라 그렇게 표시한다.
import Link from 'next/link';
import { useState } from 'react';
import { FORMAT_LABEL, type StoryCard } from './storyShape';

const LAYERS = [
  { id: 'news', label: '뉴스', hint: '무슨 일이 있었나' },
  { id: 'context', label: '맥락', hint: '왜 지금인가' },
  { id: 'data', label: '데이터', hint: '숫자로 보면' },
  { id: 'story', label: '이야기', hint: '다르게 보면' },
  { id: 'me', label: '나에게', hint: '내게 무슨 의미인가' },
] as const;
type LayerId = (typeof LAYERS)[number]['id'];

const DATA_PREVIEW = [
  { name: '기업 공시', note: '기사 속 회사의 오늘 공시' },
  { name: '통계', note: '관련 지표의 최근 흐름' },
  { name: '정책·법령', note: '시행일과 지원 사업' },
];

function SourceNote({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 text-[13px] text-gray-500">{children}</p>;
}

function LayerBody({ story, layer }: { story: StoryCard; layer: LayerId }) {
  if (layer === 'news') {
    return (
      <div>
        <ul className="space-y-2">
          {story.points.length === 0 && <li className="text-[16px] text-gray-700">핵심 정리가 아직 없는 기사예요.</li>}
          {story.points.map((p) => (
            <li key={p} className="flex gap-2 text-[16px] leading-relaxed text-gray-900">
              <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2f5fcf]" />
              <span>{p}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={story.href} className="rounded-md bg-[#2f5fcf] px-4 py-2 text-[14px] font-semibold text-white">
            기사 전체 보기
          </Link>
          {story.sourceUrl && (
            <a href={story.sourceUrl} target="_blank" rel="noopener noreferrer" className="rounded-md border border-gray-300 px-4 py-2 text-[14px] font-semibold text-gray-800">
              서울경제 원문
            </a>
          )}
        </div>
      </div>
    );
  }
  if (layer === 'context') {
    return (
      <div>
        <p className="text-[16px] leading-relaxed text-gray-900">{story.context || '이 기사의 배경 설명이 아직 없어요.'}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/timeline" className="rounded-md border border-gray-300 px-4 py-2 text-[14px] font-semibold text-gray-800">타임라인으로 이어 보기</Link>
          <Link href="/timemachine" className="rounded-md border border-gray-300 px-4 py-2 text-[14px] font-semibold text-gray-800">그때의 지면 보기</Link>
        </div>
      </div>
    );
  }
  if (layer === 'data') {
    return (
      <div>
        <div className="grid gap-2 sm:grid-cols-3">
          {DATA_PREVIEW.map((d) => (
            <div key={d.name} className="rounded-lg border border-dashed border-gray-300 bg-[#f8f8f6] p-3">
              <p className="text-[14px] font-semibold text-gray-800">{d.name}</p>
              <p className="mt-1 text-[13px] text-gray-500">{d.note}</p>
            </div>
          ))}
        </div>
        <SourceNote>시안: 공시·통계·법령 연결은 준비 중이에요. 붙으면 원본 링크와 기준 시각이 함께 나옵니다.</SourceNote>
      </div>
    );
  }
  if (layer === 'story') {
    return (
      <div>
        {story.stories.length === 0 ? (
          <p className="text-[16px] text-gray-700">이 기사는 아직 레터 형식만 있어요.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {story.stories.map((f) => (
              <Link key={f} href={story.href} className="rounded-full border border-[#2f5fcf] px-4 py-2 text-[14px] font-semibold text-[#2f5fcf]">
                {FORMAT_LABEL[f]}로 보기
              </Link>
            ))}
          </div>
        )}
        <SourceNote>캐릭터와 대화로 이 기사를 풀어 보는 방식도 이 겹에 들어갈 예정이에요.</SourceNote>
      </div>
    );
  }
  return (
    <div>
      <p className="text-[16px] leading-relaxed text-gray-900">
        {story.category ? `「${story.category}」` : '이 주제'}가 관심사라면, 비슷한 소식이 올 때 먼저 알려 드려요.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/my-lens" className="rounded-md bg-[#2f5fcf] px-4 py-2 text-[14px] font-semibold text-white">내 관심사에 담기</Link>
      </div>
      <SourceNote>시안: 알림 발송은 준비 중이라 지금은 관심사 설정까지만 연결돼요.</SourceNote>
    </div>
  );
}

export function AgenticHome({ stories }: { stories: StoryCard[] }) {
  const [activeId, setActiveId] = useState(stories[0]?.id ?? '');
  const [layer, setLayer] = useState<LayerId>('news');
  const [q, setQ] = useState('');
  const active = stories.find((s) => s.id === activeId) ?? stories[0];
  const rest = stories.filter((s) => s.id !== active?.id);
  const suggestions = stories.slice(0, 3).map((s) => `${s.headline} 쉽게 설명해줘`);

  return (
    <main className="mx-auto max-w-container px-5 pb-16 pt-8">
      <section aria-labelledby="ask-title">
        <p className="text-[13px] font-semibold text-[#2f5fcf]">뉴스 + 세상의 이야기</p>
        <h1 id="ask-title" className="mt-1 text-[32px] font-bold leading-tight text-gray-900">궁금한 걸 물어보세요</h1>
        <p className="mt-2 text-[16px] text-gray-600">서울경제 기사와 데이터로 찾아 드려요.</p>
        <form action="/search" method="get" className="mt-4 flex gap-2">
          <input
            name="q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="예: 요즘 반도체 수출은 왜 늘었어?"
            aria-label="질문 입력"
            className="min-w-0 flex-1 rounded-lg border border-gray-300 px-4 py-3 text-[16px] outline-none focus:border-[#2f5fcf]"
          />
          <button type="submit" className="shrink-0 rounded-lg bg-[#2f5fcf] px-5 py-3 text-[16px] font-semibold text-white">물어보기</button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button key={s} type="button" onClick={() => setQ(s)} className="rounded-full bg-[#f8f8f6] px-3 py-1.5 text-left text-[13px] text-gray-700">
              {s}
            </button>
          ))}
        </div>
        <SourceNote>시안: 지금은 서울경제 기사 검색으로 이어져요. 근거를 단 대화 답변은 다음 단계에서 붙입니다.</SourceNote>
      </section>

      {active && (
        <section aria-labelledby="today-title" className="mt-12">
          <h2 id="today-title" className="text-[24px] font-bold text-gray-900">오늘의 이야기</h2>
          <article className="mt-4 overflow-hidden rounded-xl border border-gray-200">
            {active.photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={active.photo} alt="" className="h-56 w-full object-cover sm:h-72" />
            )}
            <div className="p-5">
              <p className="text-[13px] text-gray-500">{[active.category, active.date].filter(Boolean).join(' · ')}</p>
              <h3 className="mt-1 text-[24px] font-bold leading-snug text-gray-900">{active.headline}</h3>
              <div role="tablist" aria-label="기사를 여는 다섯 겹" className="mt-5 flex flex-wrap gap-2">
                {LAYERS.map((l) => (
                  <button
                    key={l.id}
                    role="tab"
                    type="button"
                    aria-selected={layer === l.id}
                    onClick={() => setLayer(l.id)}
                    className={`rounded-full px-4 py-2 text-[14px] font-semibold ${layer === l.id ? 'bg-[#2f5fcf] text-white' : 'bg-[#f8f8f6] text-gray-700'}`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-[13px] text-gray-500">{LAYERS.find((l) => l.id === layer)?.hint}</p>
              <div role="tabpanel" className="mt-3">
                <LayerBody story={active} layer={layer} />
              </div>
            </div>
          </article>
        </section>
      )}

      {rest.length > 0 && (
        <section aria-labelledby="more-title" className="mt-12">
          <h2 id="more-title" className="text-[20px] font-bold text-gray-900">이 기사들도 겹쳐 읽어 보세요</h2>
          <ul className="mt-3 divide-y divide-gray-200 border-y border-gray-200">
            {rest.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-[13px] text-gray-500">{[s.category, s.date].filter(Boolean).join(' · ')}</p>
                  <p className="truncate text-[16px] font-semibold text-gray-900">{s.headline}</p>
                </div>
                <button
                  type="button"
                  onClick={() => { setActiveId(s.id); setLayer('news'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                  className="shrink-0 rounded-md border border-gray-300 px-3 py-2 text-[13px] font-semibold text-gray-800"
                >
                  여기서 열기
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-10 text-[13px] text-gray-500">
        이전 화면은 <Link href="/classic" className="underline">기존 홈</Link>에서 볼 수 있어요.
      </p>
    </main>
  );
}

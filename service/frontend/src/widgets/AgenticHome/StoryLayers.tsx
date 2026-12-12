'use client';

// 기사 한 건을 뉴스·맥락·데이터·이야기·나에게 다섯 겹으로 여는 카드. 대화 답변 안에서 쓴다.
// 뉴스·맥락·이야기는 실제 기사 데이터, 데이터·알림은 연결 준비 중이라 "시안"으로 표시한다.
import Link from 'next/link';
import { useState } from 'react';
import { FORMAT_LABEL, type StoryCard } from './storyShape';

const LAYERS = [
  { id: 'news', label: '뉴스' },
  { id: 'context', label: '맥락' },
  { id: 'data', label: '데이터' },
  { id: 'story', label: '이야기' },
  { id: 'me', label: '나에게' },
] as const;
type LayerId = (typeof LAYERS)[number]['id'];

const BTN_PRIMARY = 'rounded-lg bg-[#2f5fcf] px-4 py-2 text-[14px] font-semibold text-white';
const BTN_LINE = 'rounded-lg border border-gray-300 px-4 py-2 text-[14px] font-semibold text-gray-800';

function Draft({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 text-[13px] text-gray-500">{children}</p>;
}

function Body({ story, layer }: { story: StoryCard; layer: LayerId }) {
  if (layer === 'news') {
    return (
      <div>
        <ul className="space-y-2">
          {story.points.length === 0 && <li className="text-[16px] text-gray-700">핵심 정리가 아직 없는 기사예요.</li>}
          {story.points.map((p) => (
            <li key={p} className="flex gap-2 text-[16px] leading-relaxed text-gray-900">
              <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2f5fcf]" />
              <span>{p}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={story.href} className={BTN_PRIMARY}>기사 전체 보기</Link>
          {story.sourceUrl && <a href={story.sourceUrl} target="_blank" rel="noopener noreferrer" className={BTN_LINE}>서울경제 원문</a>}
        </div>
      </div>
    );
  }
  if (layer === 'context') {
    return (
      <div>
        <p className="text-[16px] leading-relaxed text-gray-900">{story.context || '이 기사의 배경 설명이 아직 없어요.'}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/timeline" className={BTN_LINE}>타임라인으로 이어 보기</Link>
          <Link href="/timemachine" className={BTN_LINE}>그때의 지면 보기</Link>
        </div>
      </div>
    );
  }
  if (layer === 'data') {
    return (
      <div>
        <div className="grid gap-2 sm:grid-cols-3">
          {[['기업 공시', '기사 속 회사의 오늘 공시'], ['통계', '관련 지표의 최근 흐름'], ['정책·법령', '시행일과 지원 사업']].map(([name, note]) => (
            <div key={name} className="rounded-lg border border-dashed border-gray-300 bg-[#f8f8f6] p-3">
              <p className="text-[14px] font-semibold text-gray-800">{name}</p>
              <p className="mt-1 text-[13px] text-gray-500">{note}</p>
            </div>
          ))}
        </div>
        <Draft>시안: 공시·통계·법령 연결은 준비 중이에요. 붙으면 원본 링크와 기준 시각이 함께 나옵니다.</Draft>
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
              <Link key={f} href={story.href} className="rounded-full border border-[#2f5fcf] px-4 py-2 text-[14px] font-semibold text-[#2f5fcf]">{FORMAT_LABEL[f]}로 보기</Link>
            ))}
          </div>
        )}
        <Draft>캐릭터와 대화로 이 기사를 풀어 보는 방식도 이 겹에 들어갈 예정이에요.</Draft>
      </div>
    );
  }
  return (
    <div>
      <p className="text-[16px] leading-relaxed text-gray-900">{story.category ? `「${story.category}」` : '이 주제'}가 관심사라면, 비슷한 소식이 올 때 먼저 알려 드려요.</p>
      <div className="mt-4"><Link href="/my-lens" className={BTN_PRIMARY}>내 관심사에 담기</Link></div>
      <Draft>시안: 알림 발송은 준비 중이라 지금은 관심사 설정까지만 연결돼요.</Draft>
    </div>
  );
}

export function StoryLayers({ story, startLayer = 'news' }: { story: StoryCard; startLayer?: LayerId }) {
  const [layer, setLayer] = useState<LayerId>(startLayer);
  return (
    <article className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
      <div className="flex gap-4 p-4">
        {story.photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={story.photo} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover sm:h-24 sm:w-24" />
        )}
        <div className="min-w-0">
          <p className="text-[13px] text-gray-500">{[story.category, story.date].filter(Boolean).join(' · ')}</p>
          <h3 className="mt-0.5 text-[18px] font-bold leading-snug text-gray-900">{story.headline}</h3>
        </div>
      </div>
      <div role="tablist" aria-label="기사를 여는 다섯 겹" className="flex flex-wrap gap-2 px-4">
        {LAYERS.map((l) => (
          <button
            key={l.id}
            role="tab"
            type="button"
            aria-selected={layer === l.id}
            onClick={() => setLayer(l.id)}
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${layer === l.id ? 'bg-[#2f5fcf] text-white' : 'bg-[#f8f8f6] text-gray-700'}`}
          >
            {l.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="p-4 pt-3"><Body story={story} layer={layer} /></div>
    </article>
  );
}

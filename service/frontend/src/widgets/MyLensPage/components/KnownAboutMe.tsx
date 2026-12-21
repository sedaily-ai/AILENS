'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { GLANCES, MOMENTS } from '@ailens/domain';
import { clearChoice, readChoice } from '@/shared/lib/onboardingStorage';
import { ReadingHistoryControls } from './ReadingHistoryControls';

type Category = { slug: string; label: string; count: number };

// 에이전트가 제안할 때 참고하는 정보를 한 줄로 보여 준다(N0: 새로 수집하는 것 없이 이미 있는 데이터만).
// 근거와 지우는 길은 '기준 보기'를 펼치면 나온다 — 평소에는 읽을거리를 가리지 않게 접어 둔다.
export function KnownAboutMe({ owner, categories, viewedNews, viewedLetters, followedCount, loading, available }: {
  owner?: string; categories: Category[]; viewedNews: number; viewedLetters: number; followedCount: number | null; loading: boolean; available: boolean;
}) {
  // 홈에서 고른 시간대·형태는 이 기기의 localStorage에 있다(서버 하이드레이션과 달라지지 않게 마운트 뒤에 읽는다).
  const [choice, setChoice] = useState<{ moment: string; glance: string } | null | undefined>(undefined);
  useEffect(() => {
    void Promise.resolve().then(() => setChoice(readChoice()));
  }, []);
  const moment = MOMENTS.find((m) => m.id === choice?.moment);
  const glance = GLANCES.find((g) => g.id === choice?.glance);
  const viewed = viewedNews + viewedLetters;
  // 열람이 적을 때 막대는 '1편'만 줄줄이 늘어서 의미가 없다 — 분야 이름만 보여 준다.
  const enough = viewed >= 5;

  return (
    <section id="ml-known" className="kn" aria-labelledby="kn-title">
      <style>{CSS}</style>
      <h2 id="kn-title" className="kn-title">추천 기준</h2>
      <p className="kn-line">
        {loading ? '열람 기록을 불러오고 있어요.' : !available ? '열람 기록을 불러오지 못해 최신 글 순으로 보여 드려요.' : categories.length
          ? <><b>{categories.slice(0, 3).map(c => c.label).join('·')}</b>{enough ? ` 글을 자주 읽어서` : ' 글을 읽으신 기록을 바탕으로'} 이 순서로 골랐어요.</>
          : '아직 읽은 기록이 없어 최신 글 순으로 보여 드려요. 읽을수록 내 분야에 맞춰져요.'}
        {moment && glance && <> 홈에서 고른 <b>{moment.short}엔 {glance.label}부터</b> <Link href="/" className="kn-edit" onClick={() => clearChoice()}>바꾸기</Link></>}
        {followedCount ? <> · 팔로우 에디터 <b>{followedCount}명</b></> : null}
      </p>
      <details className="kn-more">
        <summary>이 정보는 어디서 왔나요 <ChevronDown size={14} aria-hidden /></summary>
        <div className="kn-more-body">
          <p>뉴스 습관은 홈에서 직접 고른 값이고 이 기기에만 저장돼요. 분야는 최근 90일 동안 열람한 {viewed ? `${viewed}편` : '글'}(화면에 10초 이상 보인 글, 같은 글은 한 편)을 세어 상위 분야를 보여 줘요. 팔로우한 에디터의 새 레터를 먼저 보여 드려요.</p>
          {owner && <ReadingHistoryControls key={owner} owner={owner} />}
        </div>
      </details>
    </section>
  );
}

const CSS = `
.kn{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin:0 0 36px;padding:14px 0 16px;border-top:1px solid var(--ml-border);border-bottom:1px solid var(--ml-border)}
.ml-page .kn-title{font-size:13px;font-weight:700;color:var(--ml-muted)}
.kn-line{flex:1;min-width:0;margin:0;font-size:13.5px;line-height:1.7;color:var(--ml-muted)}.kn-line b{color:var(--ml-ink);font-weight:600}
.kn-chips{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0;padding:0;list-style:none;flex:1;min-width:0}
.kn-chip{display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 12px;border-radius:999px;background:#fff;box-shadow:0 0 0 1px var(--ml-border);font-size:13.5px;color:var(--ml-ink);white-space:nowrap}
.kn-chip a{color:inherit}
.kn-chip em{font-style:normal;font-variant-numeric:tabular-nums;color:var(--ml-muted);font-size:12.5px}
.kn-top{font-weight:700}
.kn-habit{padding-left:6px}.kn-habit svg,.kn-habit img{flex:none}
.kn-edit{margin-left:4px;font-size:12px;color:var(--ml-muted)!important;text-decoration:underline;text-underline-offset:3px}
.kn-dim{color:var(--ml-muted)}
.kn-more{flex-basis:100%;font-size:12.5px;color:var(--ml-muted)}
.kn-more summary{display:inline-flex;align-items:center;gap:4px;cursor:pointer;list-style:none}
.kn-more summary::-webkit-details-marker{display:none}
.kn-more[open] summary svg{transform:rotate(180deg)}
.kn-more-body{display:flex;flex-direction:column;gap:10px;max-width:640px;margin-top:10px;line-height:1.7}
`;

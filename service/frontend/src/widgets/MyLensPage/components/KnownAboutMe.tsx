'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { GLANCES, MOMENTS } from '@ailens/domain';
import { Mascot, mascotFor } from '@/features/onboarding';
import { clearChoice, readChoice } from '@/shared/lib/onboardingStorage';
import { ReadingHistoryControls } from './ReadingHistoryControls';

type Category = { slug: string; label: string; count: number };

// 에이전트가 제안할 때 참고하는 정보를 한곳에 모아 보여 준다(N0: 새로 수집하는 것 없이 이미 있는 데이터만).
// 각 칸에는 근거(어디서 왔는지)를 같이 적고, 지우거나 바꾸는 길을 바로 둔다.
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
  const max = Math.max(1, ...categories.map((c) => c.count));
  const viewed = viewedNews + viewedLetters;

  return (
    <section id="ml-known" className="kn" aria-labelledby="kn-title">
      <style>{CSS}</style>
      <div className="ml-section-title">
        <div>
          <h2 id="kn-title">내가 알고 있는 것</h2>
          <p className="ml-helper">LENS가 추천하고 제안할 때 참고하는 정보예요. 직접 지우거나 바꿀 수 있어요.</p>
        </div>
      </div>
      <div className="kn-grid">
        <article className="kn-card kn-habit" aria-label="내 뉴스 습관">
          <h3>내 뉴스 습관</h3>
          {moment && glance ? (
            <>
              <div className="kn-habit-row">
                <Mascot name={mascotFor(moment.id, glance.id)} height={96} breathe={false} />
                <p className="kn-big">{moment.short}엔<br />{glance.label}부터</p>
              </div>
              <p className="kn-why">홈에서 직접 고른 값이에요 · 이 기기에만 저장돼요</p>
              <div className="kn-actions">
                <Link href="/" className="ml-text-link" onClick={() => clearChoice()}>다시 고르기</Link>
              </div>
            </>
          ) : choice === undefined ? (
            <p className="ml-helper" role="status">불러오는 중이에요.</p>
          ) : (
            <>
              <p className="ml-helper">아직 고른 습관이 없어요. 홈에서 뉴스를 보는 시간대와 먼저 보이는 형태를 고르면 여기에 나타나요.</p>
              <div className="kn-actions"><Link href="/" className="ml-text-link">홈에서 고르기</Link></div>
            </>
          )}
        </article>

        <article className="kn-card" aria-label="자주 보는 분야">
          <h3>자주 보는 분야</h3>
          {loading ? (
            <p className="ml-helper" role="status">불러오는 중이에요.</p>
          ) : !available ? (
            <p className="ml-helper">열람 기록을 불러오지 못했어요.</p>
          ) : categories.length ? (
            <ul className="kn-bars">
              {categories.map((c) => (
                <li key={c.slug}>
                  <span className="kn-label">{c.label}</span>
                  <span className="kn-track"><i style={{ width: `${Math.max(8, (c.count / max) * 100)}%` }} /></span>
                  <span className="kn-count">{c.count}편</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ml-helper">아직 열람한 글이 없어요. 글을 읽으면 자주 보는 분야가 쌓여요.</p>
          )}
          <p className="kn-why">최근 90일 동안 열람한 {viewed ? `${viewed}편` : '글'}을 같은 글은 한 편으로 세어 상위 5개 분야를 보여 줘요.</p>
          {owner && <ReadingHistoryControls key={owner} owner={owner} />}
        </article>

        <article className="kn-card" aria-label="팔로우">
          <h3>팔로우한 에디터</h3>
          <p className="kn-big">{followedCount === null ? '·' : `${followedCount}명`}</p>
          <p className="kn-why">에디터를 팔로우하면 그 에디터의 새 레터를 먼저 보여 줘요.</p>
          <div className="kn-actions"><a href="#ml-editors-title" className="ml-text-link">목록 보기</a></div>
        </article>
      </div>
    </section>
  );
}

const CSS = `
.kn{margin:0 0 40px}
.kn-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:18px}
.kn-card{display:flex;flex-direction:column;gap:10px;min-width:0;padding:18px 18px 16px;border-radius:14px;background:var(--ml-soft,#f5f7fa)}
.kn-card h3{font-size:13px;font-weight:700;color:var(--ml-muted,#647084);letter-spacing:-.2px}
.kn-habit-row{display:flex;align-items:flex-end;gap:12px}
.kn-big{font-family:'Noto Serif KR',serif;font-size:20px;font-weight:800;line-height:1.35;letter-spacing:-.02em;color:var(--ml-ink,#111827);word-break:keep-all}
.kn-why{font-size:12px;line-height:1.5;color:var(--ml-muted,#647084);word-break:keep-all}
.kn-actions{display:flex;gap:12px;margin-top:auto}
.kn-bars{display:flex;flex-direction:column;gap:9px;margin:0;padding:0;list-style:none}
.kn-bars li{display:grid;grid-template-columns:64px minmax(0,1fr) 36px;align-items:center;gap:8px;font-size:13px}
.kn-label{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.kn-track{display:block;height:8px;border-radius:4px;background:#e4e9f2;overflow:hidden}
.kn-track i{display:block;height:100%;border-radius:4px;background:var(--ml-blue,#2f5fcf)}
.kn-count{text-align:right;color:var(--ml-muted,#647084);font-variant-numeric:tabular-nums}
@media(max-width:900px){.kn-grid{grid-template-columns:1fr}}
`;

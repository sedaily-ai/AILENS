'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { PaperDateNav } from '@/shared/ui/navigation/PaperDateNav';
import { ArticlePending } from '@/shared/ui/effects/ArticlePending';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { fetchLensPosts, type CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { useServerSeededList } from '@/shared/hooks/useServerSeededList';
import styles from './HomePaper.module.css';
import { PaperTakes } from './PaperTakes';
import { ArchivePaper } from './paper/ArchivePaper';
import { cardExcerpt, fullPaperDate, paperHeadline } from './paper/paperText';
import { paperStyles } from './paper/paperStyles';
import { LOOKS, PAPER_BASE, PAPER_FOLD, PAPER_AGE, type PaperColors, type LookKey } from './paper/paperTheme';
import type { EditorPicks } from '../../lib/editorPicks';
import { SECTIONS, pickSection, paperTitle } from '@/features/news-feed/lib/paperSections';
import { completeFirst } from '@/features/news-feed/lib/readyFormats';
import type { RestDay } from '@/shared/lib/content/homeEdition';
import { PaperDashboard } from './PaperDashboard';
import { paperTuneVars, usePaperTune } from './PaperTuner';

type Props = {
  initialItems?: CmsLens[];
  paperDates?: string[];
  variant?: 'home' | 'archive';
  editorPicks?: EditorPicks;
  restDay?: RestDay | null;
  /** 지난 지면에서는 전체보기 링크 대신 날짜 선택 달력을 받는다. */
  headerAction?: ReactNode;
  intro?: ReactNode;
  side?: ReactNode;
  below?: (date: string) => ReactNode;
  tail?: (date: string) => ReactNode;
};

export function LensPreviewSection({
  initialItems, paperDates, variant = 'home', headerAction, intro, tail, side, below, restDay = null, editorPicks,
}: Props) {
  const latest = useServerSeededList<CmsLens[], null>(initialItems, null, () => fetchLensPosts(100), (data) => data.length > 0 /* 빈 응답으로 SSR 프리페치 결과를 덮지 않는다 */);
  // 지면 질감·사진 톤(CSS 변수). 개발 서버에서는 오른쪽 조절 패널로 바꿀 수 있다(PaperTuner.tsx).
  const [tune, setTune] = usePaperTune();
  // 시안 비교 룩 — 주소의 ?look= 값(마운트 후 1회). 기본 외 룩은 정해진 질감값을 쓴다.
  // 기본 시안은 실사형(2026-12-16 확정). 다른 시안은 ?look= 로 비교용.
  const [look, setLook] = useState<LookKey>('real');
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('look');
    if (q && Object.hasOwn(LOOKS, q)) {
      // 주소 쿼리는 클라이언트에서만 읽을 수 있다(정적 캐시 HTML은 기본 룩) — 마운트 후 1회 반영.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLook(q as LookKey);
      const t = LOOKS[q as LookKey].tune;
      if (t) setTune(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 마운트 1회만
  }, []);
  const homePaper = variant === 'home' && look === 'real';
  const PAPER: PaperColors = { ...PAPER_BASE, ...LOOKS[look].paper };
  // 탭으로 지면을 고르면 고른 지면 안의 기사 4건(히어로 1 + 작은 카드 3)이 신문 1면처럼 동시에 보인다.
  const [activeTab, setActiveTab] = useState(0);
  /** 홈 대표 자리에 세운 기사의 순번. 면이나 날짜를 바꾸면 첫 기사로 돌아간다. */
  const [articleAt, setArticleAt] = useState(0);
  const [turnDir, setTurnDir] = useState<1 | -1>(1);

  const [archive, setArchive] = useState<{ date: string; posts: CmsLens[] } | null>(null);
  const [loading, setLoading] = useState('');
  const [failed, setFailed] = useState('');
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const items = archive?.posts ?? latest;
  const latestDate = restDay?.paper ?? latest?.[0]?.date;

  async function selectIssue(date: string) {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setFailed('');
    setLoading(date);
    try {
      let posts = latest;
      if (date !== latestDate) {
        const response = await fetch(`/api/paper/${date}`, { signal: request.signal });
        if (!response.ok) throw new Error('지면 조회 실패');
        posts = (await response.json()).posts as CmsLens[];
      }
      if (request.signal.aborted) return;
      if (!posts?.length || (date !== latestDate && posts.some(post => post.date !== date))) {
        throw new Error('지면 날짜 불일치');
      }
      setArchive(date === latestDate ? null : { date, posts });
      setActiveTab(current => pickSection(posts, current).length ? current :
        Math.max(0, SECTIONS.findIndex((_, index) => pickSection(posts, index).length)));
      setArticleAt(0);
    } catch {
      if (!request.signal.aborted) setFailed(date);
    } finally {
      if (!request.signal.aborted) setLoading('');
    }
  }

  // 탭 전환 방향에 따라 지면이 넘어가는 모션 방향을 정한다(오른쪽 탭이면 왼쪽으로).
  function selectTab(i: number) {
    if (i === activeTab) return;
    setTurnDir(i > activeTab ? 1 : -1);
    setActiveTab(i);
    setArticleAt(0);
  }

  // 탭(지면) 하나 안의 기사 최대 4건 — display_order가 있으면 같은 날짜 안에서 오름차순, 날짜는 최신 우선.
  // 이 4건을 "히어로 1 + 작은 카드 3"으로 동시에 보여 준다.
  const activeSection = SECTIONS[activeTab];
  const picked = pickSection(items ?? [], activeTab);
  // 같은 날짜 안에서만 네 형식을 모두 갖춘 글을 먼저 보인다.
  const sectionArticles = homePaper ? completeFirst(picked) : picked;

  const hero = sectionArticles[0] ?? null;
  // 신문이 없는 날은 띠에 그날 날짜를 쓰고, 지난 지면 링크는 가장 최근 지면으로 보낸다.
  const shownDate = restDay?.day ?? hero?.date;
  const issueDate = archive?.date ?? restDay?.paper ?? sectionArticles[articleAt]?.date ?? hero?.date ?? items?.[0]?.date;
  const onlineSection = !archive && restDay?.fresh && activeTab === 0;
  if (!items?.length) return null;

  return (
    <section className={variant === 'home' ? 'lz-home' : undefined} style={{ padding: variant === 'home' ? 0 /* 위 간격은 바로 위 캐러셀의 아래 여백이 정한다 */ : 'clamp(28px, 4vw, 40px) 0 0' }}>
      <style>{paperStyles(PAPER, look)}</style>

      {variant === 'home' && (
        // 소개 영역 — /start의 "하루의 틈" 장면 카드(2026-12-16). 없으면 비운다.
        intro ?? null
      )}

      <div
        id={variant === 'home' ? 'paper' : undefined}
        className={homePaper ? `lz-paper ${styles.front}` : 'lz-paper'}
        style={{
          // 지면 — 미색 신문 용지 + 옅은 종이 결. 웹 카드처럼 보이던 둥근 모서리·떠 있는 그림자는 없애고, 바닥에 닿은 얇은 그림자 한 겹만 둔다.
          backgroundColor: PAPER.bg,
          backgroundImage: `${PAPER_FOLD}, ${PAPER_AGE}`,
          ...paperTuneVars(tune),
          boxShadow: '0 1px 0 rgba(60,50,35,.05), 0 2px 6px -4px rgba(60,50,35,.18)',
          border: `1px solid ${PAPER.edge}`,
          borderRadius: 0,
          padding: homePaper ? 'clamp(18px, 1.8vw, 26px) clamp(18px, 2vw, 28px) 28px' : 'clamp(22px, 3vw, 34px) clamp(18px, 2.8vw, 32px) clamp(18px, 2.6vw, 28px)',
          color: PAPER.ink,
        }}
      >
        {/* 홈은 헤더 가운데의 LENS가 제호라 여기에 다시 두지 않는다. 지난 지면은 왼쪽에 면수를 둔다. */}
        {!homePaper && <div className="lz-np" aria-hidden>
          <span className="lz-ear lz-ear-l">
            <span className="lz-ear-k">{variant === 'archive' ? '지난 지면' : '오늘의 지면'}</span>
            <span className="lz-ear-v">{SECTIONS.length}개 면 · 기사 {SECTIONS.reduce((n, _s, i) => n + Math.min(4, pickSection(items, i).length), 0)}건</span>
          </span>
          <span className="lz-np-center">
            <span className="lz-np-title">AI LENS</span>
            <span className="lz-np-sub"><span className="lz-orn" aria-hidden>◆</span>서울경제신문이 만드는 오늘의 지면<span className="lz-orn" aria-hidden>◆</span></span>
          </span>
        </div>}
        {/* 홈에서는 지면 탭 위에 날짜 이동을 표시한다. */}
        {homePaper ? <h2 className="sr-only">{restDay ? fullPaperDate(shownDate) : paperTitle(shownDate)}</h2> : <div className="lz-mast">
          <div className="lz-mast-l">
            {/* 실제 날짜를 제목으로 사용해 날짜를 넘겨도 제목이 맞도록 한다. 화면에는 지면처럼 연도까지 쓴 날짜를 보인다. */}
            <h2 className="lz-kick"><span className="sr-only">{restDay ? fullPaperDate(shownDate) : paperTitle(shownDate)}</span><span aria-hidden>{fullPaperDate(shownDate)}</span></h2>
          </div>
          {/* 지난 지면 목록 페이지로 이동하는 "전체보기 →" 링크. /paper는 리다이렉트라 전환 중 빈 화면이 비치므로 지면 날짜로 직접 이동한다. 날짜 이동은 해당 페이지에서 한다. */}
          <div className="flex items-center flex-shrink-0" style={{ gap: 6 }}>
            {/* 실제 서울경제 지면의 날짜 띠 오른쪽 창간일 표기 */}
            <span className="lz-founded" aria-hidden>1960년 8월 1일 창간</span>
            {headerAction ?? (
              <Link href={issueDate ? `/paper/${issueDate}` : '/paper'} className="lz-mast-link flex-shrink-0">
                전체보기 →
                <ArticlePending />
              </Link>
            )}
          </div>
        </div>}
        {/* 화면 맨 아래(SiteFooter)의 같은 이름 링크와 주소가 같다. */}
        {homePaper && (
          <nav className={styles.about} aria-label="서비스 안내">
            <div>
              <Link href="/onboarding" prefetch={false}>서비스 소개</Link>
              <Link href="/about" prefetch={false}>회사소개</Link>
            </div>
          </nav>
        )}
        {restDay?.online?.length ? (
          <section className={styles.online} aria-label="오늘의 온라인 기사">
            <div className={styles.onlineHeading}><h2>{Number(restDay.day.slice(5, 7))}월 {Number(restDay.day.slice(8))}일 온라인 주요 기사</h2><small aria-hidden>서울경제 원문 ↗</small></div>
            <ul>{restDay.online.map(article => (
              <li key={article.url}><a href={article.url} target="_blank" rel="noopener noreferrer">
                <span className={styles.category}>{article.category}</span>{article.title}<span className="sr-only"> 서울경제 원문, 새 창</span>
              </a></li>
            ))}</ul>
          </section>
        ) : restDay && !archive && (
          <p className={styles.rest}>{Number(restDay.day.slice(5, 7))}월 {Number(restDay.day.slice(8))}일자 AI LENS 지면이 아직 없어요. {restDay.fresh ? '종합은 그날 나온 기사, 나머지 면은 가장 최근 지면이에요.' : '가장 최근 지면을 보여드려요.'}</p>
        )}
        <div>
        <div className="min-w-0">
        {/* 지면 탭 — 신문 섹션 색인(면 기호 + 섹션명 + 기사 수). */}
        {homePaper && issueDate && <div className={styles.dateBar}>
          <span role="status">{loading ? `${loading} 지면 불러오는 중…` : <time dateTime={issueDate}><span>{fullPaperDate(issueDate)} 지면</span></time>}</span>
          {latestDate && <button disabled={!archive && !loading} className={styles.latestIssue} onClick={() => selectIssue(latestDate)} type="button">최신 지면</button>}
          {paperDates?.length
            ? <PaperDateNav date={issueDate} dates={paperDates} select={selectIssue} />
            : <Link href={`/paper/${issueDate}`}>지난 지면 보기</Link>}
        </div>}
        {failed && <p role="alert">지면을 불러오지 못했습니다. <Link href={`/paper/${failed}`}>{failed} 지면 열기</Link></p>}
        {homePaper && onlineSection && <p className={styles.rest}>{fullPaperDate(shownDate)} 온라인 기사</p>}
        <div className="lz-tabbar">
          <div className="lz-tabs" role="group" aria-label="지면 고르기">
            {SECTIONS.map((s, i) => {
              const isActive = i === activeTab;
              const name = s.paperSection === '전체' ? '종합' : s.paperSection;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => selectTab(i)}
                  aria-pressed={isActive}
                  aria-label={s.label}
                  className={`lz-tab${isActive ? ' is-active' : ''}`}
                >
                  <span className="lz-tab-name" aria-hidden>{name}</span>
                </button>
              );
            })}
          </div>
          {homePaper && (
            <div className={styles.right}>
            {sectionArticles.length > 1 && <div className={styles.pager} role="group" aria-label="대표 기사 넘기기">
              <span aria-live="polite">기사 {articleAt + 1} / {sectionArticles.length}</span>
              <button type="button" aria-label="이전 기사" disabled={articleAt === 0} onClick={() => setArticleAt(articleAt - 1)}><ChevronLeft size={18} aria-hidden /></button>
              <button type="button" aria-label="다음 기사" disabled={articleAt >= sectionArticles.length - 1} onClick={() => setArticleAt(articleAt + 1)}><ChevronRight size={18} aria-hidden /></button>
            </div>}
            </div>
          )}
        </div>

        {!hero ? (
          <div style={{ padding: '48px 20px', textAlign: 'center' }}>
            <p style={{ fontSize: 14, color: PAPER.meta, fontWeight: 600 }}>
              {activeSection.label}을 준비하고 있어요.
            </p>
          </div>
        ) : (
          <div className="lz-book">
            <div key={activeTab} className="lz-turn" style={{ ['--dir' as string]: turnDir }}>
              {homePaper
                ? <PaperDashboard posts={sectionArticles} at={articleAt} titleOf={paperHeadline} excerptOf={cardExcerpt} side={side} />
                : <ArchivePaper sectionLabel={activeSection.label} posts={sectionArticles} colors={PAPER} eager={variant === 'home'} />}
            </div>
          </div>
        )}
        </div>
        </div>
        {variant === 'home' && hero && below?.(shownDate ?? hero.date)}
        {/* 오늘 지면 한 줄 — 에디터 4명이 오늘 기사에서 고른 문장(홈 지면에서만). */}
        {variant === 'home' && hero && (
          <PaperTakes picks={editorPicks} />
        )}
        {variant === 'home' && hero && tail?.(shownDate ?? hero.date)}
      </div>

    </section>
  );
}

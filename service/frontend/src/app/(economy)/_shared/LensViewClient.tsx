'use client';

import type { LetterGraphics } from './components/article/figures/bodyFigure';

import { useState, type CSSProperties } from 'react';
import type { Person } from '@/shared/lib/content/sourceReporter';
import { indicators, indicatorPath } from '@/shared/constants/publicIndicators';
import { watchInfo } from '@/shared/lib/seo/lens/watch';
import Image from 'next/image';
import { displayHeadline, seoHeadline } from '@ailens/domain';
import Link from 'next/link';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { kstDateTimeLabel } from '@/shared/lib/date/date';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import {
  lensFormatFor,
  lensPerspectiveFor,
  pickLensPhoto,
  READING_ACCENT,
} from '@/shared/constants/lensPerspectives';
import type { ReadingItem } from './components/article/readingQueue';
import { ArticlePageShell } from '@/widgets/ArticlePageShell';
import { LensAiPanel } from '@/widgets/LensAiPanel';
import { GoogleIcon } from '@/shared/ui/icons/SocialShareIcons';
import { ArticleShareButton } from '@/shared/ui/article/ArticleShareButton';
import { ArticleFontSizeControl } from '@/shared/ui/article/ArticleFontSizeControl';
import { ArticlePrintButton } from '@/shared/ui/article/ArticlePrintButton';
import { photoCredit } from '@/shared/lib/media/photoCredit';
import { AiDisclaimer } from '@/shared/ui/notice/AiDisclaimer';
import { reporterLabel } from '@/shared/lib/content/reporterLabel';
import { articleSummary } from '@/shared/lib/content/articleSummary';
import { FormatPicker, LensFormatPanel } from './components';
import { useLensFormatTabs } from './hooks/useLensFormatTabs';
import { SITE_URL } from '@/shared/constants/site';
import { lensCategorySlug, lensPath } from '@ailens/domain';
import { categoryForDataLabel, displayCategoryLabel } from '@ailens/domain';
import { ArticleChapterNav } from './components/article/ArticleChapterNav';

import { ArticleReveal } from './components/article/ArticleReveal';
import { letterChapters } from './components/format/lensChapters';
import { renderInline } from './components/format/renderInline';
import { ArticleStickyBar } from './components/article/ArticleStickyBar';
import { ArticleToTop } from './components/article/ArticleToTop';
import { ArticleToolRail } from './components/article/ArticleToolRail';
import { ArticleSaveButton, ArticleSaveToast, useArticleSaveAction } from './components/article/ArticleSaveButton';
import { FileText, Info, SlidersHorizontal } from 'lucide-react';
import './edition.css';
import { LENS_VIEW_CSS } from './lensViewStyles';
import { ReadingQueue } from './components/article/ArticleFooterSections';

// "오늘의 이슈, 4가지 시선" 상세.
// 박스 대신 타이포 위계(헤드라인 40 > 질문 32 > 역할명 24 > 리드 18 > 본문 16 > 메타 13)와 헤어라인으로 구조를 만든다.
// 색은 서수·액센트 바·불릿 같은 작은 표식에만 쓰고, 구획은 그림자 카드 대신 헤어라인으로 나눈다.
//
// SEO: 비활성 시선도 DOM에는 항상 렌더하고 hidden으로만 감춘다.
// 조건부 렌더로 빼면 page.tsx의 NewsArticle articleBody / mainEntity(Question+acceptedAnswer 4쌍)와 실제 본문이 어긋난다.

export function LensViewClient({
  slug,
  initialLens = undefined,
  queue,
  feature,
  sourceReporter, sourceAuthors,
}: {
  /** 원문 기사에 적힌 기자. 모르면 null. */
  sourceAuthors?: Person[];
  sourceReporter?: string | null;
  feature?: { sampleStart?: number; mediaNote?: string; summary: string; graphic: LetterGraphics };
  slug: string;
  initialLens?: CmsLens | null;
  queue: ReadingItem[];
}) {
  const { lens, active, count, dir, showDesc, mediaDur, noteDur, tabRefs, select, onTabKeyDown } = useLensFormatTabs(slug, initialLens);
  // 기사 저장 — 레일과 좁은 화면 도구 줄이 같은 상태를 쓰도록 한 번만 만든다(상태 확인 요청도 한 번).
  const save = useArticleSaveAction(lens?.id ?? '');
  // 아래로 이어 읽는 중인 글. AI LENS 창이 지금 읽는 글을 근거로 답하게 한다.
  const [reading, setReading] = useState<{ id: string; title: string } | null>(null);

  if (!slug || lens === null) {
    return (
      <ArticlePageShell>
        <div className="mx-auto max-w-[680px] px-5 py-20 text-center" style={{ color: '#6b7280' }}>
          <p>이슈를 찾을 수 없어요.</p>
          <Link href="/lens" className="mt-4 inline-block text-sm underline underline-offset-4" style={{ color: '#6b7280' }}>
            시선 목록으로
          </Link>
        </div>
      </ArticlePageShell>
    );
  }

  if (!lens) {
    return <ArticlePageShell>{null}</ArticlePageShell>;
  }

  const related = indicators.filter(i => i.match.test(lens.headline + ' ' + (lens.context || '')));
  const watch = watchInfo(lens);
  const photo = pickLensPhoto(lens);
  const reporter = sourceReporter ?? reporterLabel(lens.reporter_name);
  const policies = <div className="reading-tools">
    <a href={`https://www.google.com/preferences/source?q=${new URL(SITE_URL).host}`} target="_blank" rel="noopener noreferrer" aria-label="구글 검색에서 AI LENS를 선호 출처로 추가" title="구글 검색에서 AI LENS를 선호 출처로 추가"><GoogleIcon className="size-5"/>선호 출처</a>
    <Link href="/terms#content-disclaimer"><FileText size={19}/>이용 정책</Link>
    <Link href="/about"><Info size={19}/>LENS 소개</Link>
  </div>;
  const summary = feature?.summary || articleSummary(lens);
  const lenses = lens.lenses ?? [];
  const activeFormat = lensFormatFor(lenses[active], active);
  // 레일 "듣기" — 팟캐스트 시선 탭으로 이동(없으면 항목 숨김).
  // 원문 링크는 사진 유무와 관계없이 기사 머리에 둔다.
  const showSummary = summary && summary !== lens.headline;
  const sourceLink = lens.source_url ? (
    <a
      href={lens.source_url}
      target="_blank"
      rel="noopener noreferrer"
      className="lnk"
      style={{ minHeight: 28, fontSize: 13 }}
      onClick={() => trackEvent('source_link_click', { article_id: lens.id, format: activeFormat, ...(lens.category ? { category: lens.category } : {}) })}
    >
      {lens.context?.includes('[단독]') ? '서울경제 단독 보도' : '기사 원문 보기'}
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M7 17 17 7" />
        <path d="M8 7h9v9" />
      </svg>
      <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>
        (새 창으로 열립니다)
      </span>
    </a>
  ) : null;
  // 레터 본문의 소제목 → 오른쪽 구간 목차(레터 탭일 때만 보임).
  const chapters = letterChapters(lenses.find((l, index) => lensFormatFor(l, index) === 'letter')?.paragraphs);
  const podcastIdx = lenses.findIndex((l, index) => lensFormatFor(l, index) === 'podcast');
  // 지금 고른 형식 — 형식 설명 토스트(#lens-desc)가 쓴다.
  const activeP = lensPerspectiveFor(lenses[active], active);
  const ActiveIcon = activeP.icon;

  // Header·검색 오버레이·그리드·사이드바 배선은 ArticlePageShell에서 공통 처리한다.
  return (
    <ArticlePageShell>
      {/* <style> 내부 주석은 CSS 문자열이라 SSR 응답에 그대로 실리므로 한 줄 힌트만 둔다. 설계 근거는 이 파일과 components/의 JSX 주석에 있다. */}
      <style>{LENS_VIEW_CSS}</style>

      <main id="main-content" className="art-main edition">
        <ArticleToTop />
        <ArticleStickyBar
          shortcuts={count > 1 && <nav className="compact-formats" aria-label="형식 바로가기">
            {lenses.map((item,i) => {
              const {short} = lensPerspectiveFor(item,i);
              return <button key={i} type="button" aria-pressed={active === i} onClick={() => {
                select(i);
                tabRefs.current[i]?.focus({preventScroll:true});
              }}>{short}</button>;
            })}
          </nav>}
          category={lens.category ? displayCategoryLabel(lens.category) : null}
          categoryHref={categoryForDataLabel(lens.category) ? `/${lensCategorySlug(lens.category)}` : null}
          title={lens.headline}
        />
        <ArticleReveal />
        {/* 왼쪽 도구 레일(≥1100px) — 듣기·글자 크기·저장·공유·인쇄. */}
        {/* 웹툰 탭에서는 그림에 집중하도록 저장·공유만 남긴다(레일은 본문 칸 바깥이라 그림과 겹치지 않는다). */}
        <div className="rail-host">
          <details className="rail">
            <summary><SlidersHorizontal size={18} aria-hidden/>읽기 도구</summary>
            <nav aria-label="기사 도구">
            <ArticleToolRail
              save={save}
              compact={activeFormat === 'webtoon'}
              title={seoHeadline(lens.headline)}
              url={`${SITE_URL}${lensPath(lens)}`}
              cssVar="--lens-font-scale"
              storageKey="lens-font-size"
              onListen={podcastIdx >= 0 ? () => select(podcastIdx, 'panel') : undefined}
            />
            {policies}
            </nav>
          </details>
        </div>
        <ArticleSaveToast save={save} />

        <ArticleChapterNav
          chapters={chapters}
          show={activeFormat === 'letter'}
          accent={READING_ACCENT}
        />
        {/* 오른쪽 AI LENS 창(≥1240px) — 목차 버튼 아래에 고정하고, 다음 글을 이어 읽어도 그대로 둔다. */}
        <aside className="ai-host"><LensAiPanel key={lens.id} story={reading ?? { id: lens.id, title: lens.headline }} /></aside>

        <div className="lw">
          <header className="edition-head">
            <div className="edition-credit">
              {lens.category && <b>{categoryForDataLabel(lens.category)
                ? <Link href={`/${lensCategorySlug(lens.category)}`}>{displayCategoryLabel(lens.category)}</Link>
                : lens.category}</b>}
              <time dateTime={lens.published_at ?? lens.date}>{kstDateTimeLabel(lens.published_at) ?? lens.date.replaceAll('-', '.')}</time>
              {/* 원문에 적힌 이름만 쓴다. 없으면 비워 둔다. 이 글 자체는 AI가 재구성했으므로 '원문'을 붙여 가른다. */}
              {reporter && <span>원문 {reporter}</span>}
              {!showSummary && sourceLink}
              <details className="tools-inline">
                <summary>읽기 설정 · 공유</summary>
                <div>
                  <ArticleSaveButton save={save} />
                  <ArticleShareButton title={seoHeadline(lens.headline)} url={`${SITE_URL}${lensPath(lens)}`} />
                  <ArticleFontSizeControl cssVar="--lens-font-scale" storageKey="lens-font-size" />
                  <ArticlePrintButton />
                  {policies}
                </div>
              </details>
            </div>
            <h1 id="art-h1" data-speakable="headline">{displayHeadline(lens.headline).replaceAll('·', '\u2060·\u2060')}</h1>
            {showSummary && (
              <section className="lens-brief">
                <div className="brief-title">
                  <h2>
                    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                      <defs>
                        <linearGradient id="brief-light" x2="1" y2="1">
                          <stop stopColor="#127bff" />
                          <stop offset="1" stopColor="#9143ee" />
                        </linearGradient>
                      </defs>
                      <path fill="url(#brief-light)" d="M9.5 3.5Q11 12 18 13.5Q11 15 9.5 23Q8 15 1 13.5Q8 12 9.5 3.5Z" />
                      <path fill="#8855ed" d="M18 0Q18.8 4.2 23 5Q18.8 5.8 18 10Q17.2 5.8 13 5Q17.2 4.2 18 0Z" />
                    </svg>
                    이 기사의 핵심은?
                  </h2>
                  {sourceLink}
                </div>
                <p data-speakable="summary">{renderInline(summary, [], { numbers: true })}</p>
              </section>
            )}
          </header>
        </div>

        {count > 0 && (
          <div className="lw" style={{ paddingTop: 16 }}>
          <div>
            <FormatPicker lens={lens} lenses={lenses} active={active} mediaDur={mediaDur} select={select} onTabKeyDown={onTabKeyDown} tabRefs={tabRefs} />

            {activeFormat === 'letter' && photo && (
              <section id="lens-desc" className="exhibit" aria-label="기사 한눈에 보기">
                {photo && (
                  <a className="press-photo" href={photo} target="_blank" rel="noreferrer" aria-label="기사 사진 크게 보기">
                    <Image src={photo} alt={seoHeadline(lens.headline)} fill sizes="(max-width: 752px) 100vw, 696px" priority />
                    <span>{photoCredit(photo) ? `사진 ${photoCredit(photo)}` : '사진 출처 원문 참조'} ↗</span>
                  </a>
                )}
              </section>
            )}

            {/* 형식 설명 — 탭을 누르면 나타나 다음 탭을 고르기 전까지 유지한다. 자동 소멸시키면 본문이 당겨져 화면이 흔들린다. */}
            {feature?.mediaNote && activeFormat !== 'letter' && (
              <p className="edition-update">{feature.mediaNote}</p>
            )}
            {showDesc && !feature?.mediaNote && activeFormat !== 'letter' && (
              <p key={active} id="lens-desc" role="status" className="fmt-toast" style={{ '--c': activeP.color } as CSSProperties}>
                <ActiveIcon size={16} aria-hidden style={{ flexShrink: 0, marginTop: 2, color: activeP.color }} />
                <span>{activeP.content}</span>
              </p>
            )}

            {/* ── 선택된 시선 ── 박스 없이 위계로만 구성 */}
            {lenses.map((l, i) => (
              <LensFormatPanel
                key={i}
                lens={lens}
                l={l}
                i={i}
                active={active}
                photo={photo}
                dir={dir}
                sampleStart={feature?.sampleStart}
                graphic={feature?.graphic}
                noteDur={noteDur}
              />
            ))}

            <footer className="article-end">
              {related.map(i => <Link key={i.slug} className="underline" prefetch={false} href={indicatorPath(i.slug)}>{i.title} · 기준일과 자료 보기 →</Link>)}
              <details className="my-3 text-sm leading-7">
                <summary className="cursor-pointer font-semibold">누가 취재하고 어떻게 제작했나요?</summary>
                {sourceAuthors?.map((author, index) => <p key={index}>원문 취재　{author.url ? <a className="underline" href={author.url}>{author.name}</a> : author.name} {author.title} {author.expertise}</p>)}
                {!sourceAuthors && reporter && <p>원문 취재　{reporter}</p>}
                <p>서울경제신문 AI LENS는 원문 기사를 AI로 재구성합니다. 편집팀이 발행 후 내용을 점검하고 오류를 바로잡습니다.</p>
                <Link href="/about#editorial" className="underline">편집 원칙과 정정 절차</Link>
              </details>
              {watch && <Link className="underline" prefetch={false} href={watch.path}>영상 전용 페이지에서 보기 →</Link>}
              <a className="underline" href={`mailto:webmaster@sedaily.com?subject=${encodeURIComponent('[AI LENS 정정·신고] ' + lens.headline)}&body=${encodeURIComponent('기사 ID ' + lens.id + '\n정정·신고 내용\n')}`}>이 기사 정정 요청·오류 신고</a>
              {feature && <p className="media-origin">웹툰·팟캐스트·영상은 최초 보도 기준이며, 후속 내용은 레터에 반영했습니다.</p>}
              <AiDisclaimer compact sourceUrl={lens.source_url} articleId={lens.id} format={activeFormat} />
            </footer>
          </div>
          </div>
        )}

        <div className="lw" id="read-next">
          {queue.length > 0 && <ReadingQueue key={lens.id} articleId={lens.id} cards={queue} onReading={setReading} />}
        </div>
      </main>
    </ArticlePageShell>
  );
}

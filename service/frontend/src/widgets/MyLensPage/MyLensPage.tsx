'use client';

import { useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowUpRight, BookOpen, ChevronRight } from 'lucide-react';
import { useAuth } from '@/entities/user';
import { rememberReturnTo } from '@/shared/lib/auth/returnTo';
import { LetterShelfStatus, useFollowedEditors, useLetterShelf } from '@/features/letter';
import { ArticlePageShell } from '@/widgets/ArticlePageShell';
import { DrawerPanel } from './components/DrawerPanel';
import { DashboardLetter } from './components/DashboardLetter';
import { KnownAboutMe } from './components/KnownAboutMe';
import { PersonalNews } from './components/PersonalNews';
import { useDashboardArchive } from './lib/news/useDashboardArchive';
import { useArticleShelf } from './lib/news/useArticleShelf';
import { useServerDashboard } from './lib/useServerDashboard';
import { cardLetter, newsRecommendations as mapNewsRecommendations } from './lib/dashboardApi';
import { mergeLetters } from './lib/dashboardModel';
import { useDashboardLetters } from './lib/useDashboardLetters';
import { BrowserBookmarksImport } from './components/BrowserBookmarksImport';
import { Scrapbook } from './components/Scrapbook';
import { LeadBasis, LEAD_BASIS_CSS } from './components/LeadBasis';
import { MY_LENS_CSS } from './myLensStyles';
import { SCRAPBOOK_CSS } from './components/Scrapbook';

export function MyLensPage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isLoading || isAuthenticated) return;
    rememberReturnTo(window.location.pathname + window.location.search + window.location.hash);
    router.replace('/login');
  }, [isLoading, isAuthenticated, router]);

  // 인증 확인 전에는 개인 화면의 훅을 마운트하지 않는다.
  // 로그아웃하면 화면을 내리고, 계정 변경 시 화면 상태도 새로 만든다.
  if (!isLoading && isAuthenticated && user) return <MyLensDashboard key={user.userId} />;

  return (
    <ArticlePageShell>
      <style>{MY_LENS_CSS}</style>
      <main id="main-content" tabIndex={-1} className="ml-page" aria-busy={isLoading}>
        <p className="ml-loading" role="status">{isLoading ? '로그인 상태를 확인하고 있어요.' : '나의 LENS는 로그인 후 이용할 수 있어요. 로그인 화면으로 이동합니다.'}</p>
        {!isLoading && <Link href="/login" className="ml-text-link">로그인하기 <ChevronRight size={14} /></Link>}
      </main>
    </ArticlePageShell>
  );
}

function MyLensDashboard() {
  const params = useSearchParams();
  const requestedTab = params.get('tab');
  // 메뉴는 홈·내 서랍 두 탭이다. 알림 설정(settings)·이용 기록(records) 탭은 2026-10-19 기능 다이어트로 제거했고, 옛 주소는 홈으로 연다.
  const tab = requestedTab === 'archive' ? 'archive' : 'home';
  const { user, logout } = useAuth();
  const router = useRouter();
  // 옛 주소 정리. 목적지는 이 규칙에 다시 걸리지 않아 반복 이동이 없다. CloudFront 캐시 키에 쿼리가 없어 서버 리다이렉트는 쓰지 않는다.
  //  - ?tab=records|settings(제거된 탭): tab을 지워 홈으로 연다. 북마크가 옛 주소로 남지 않게 주소창에서도 지운다.
  //  - ?sentence=…(제거된 저장 문장 관련 글, 2026-10-19): sentence를 지운다. 서랍은 그대로 열린다.
  useEffect(() => {
    const legacyTab = requestedTab === 'records' || requestedTab === 'settings';
    if (!legacyTab && !params.has('sentence')) return;
    const next = new URLSearchParams(params.toString());
    if (legacyTab) next.delete('tab');
    next.delete('sentence');
    const qs = next.toString();
    router.replace(`/my-lens${qs ? `?${qs}` : ''}`);
  }, [requestedTab, params, router]);
  const authRedirectStarted = useRef(false);
  // 대시보드 집계는 홈에서만 쓴다. 내 서랍은 문장(/api/archive)·저장 레터를 따로 불러오므로 요청하지 않는다.
  const server = useServerDashboard(user?.userId, 'home', tab === 'home');
  const needsLetters = tab === 'home' || tab === 'archive';
  const needsShelf = needsLetters;
  const shelf = useLetterShelf(needsShelf);
  const archive = useDashboardArchive(tab === 'archive');
  const articleShelf = useArticleShelf(tab === 'archive');
  const follow = useFollowedEditors(tab === 'home');
  const data = useDashboardLetters(needsLetters && shelf.ready);
  const rawProfile = server.data?.profile.data;
  const profile = { categories: (rawProfile?.categories ?? []).map(item => ({slug:item.key,label:item.label,count:item.distinct_contents})) };
  const recommended = (server.data?.letters.data?.items ?? []).map(cardLetter);
  const letters = useMemo(() => mergeLetters(mergeLetters(data.letters, shelf.savedLetters), (server.data?.letters.data?.items ?? []).map(cardLetter)), [data.letters, shelf.savedLetters, server.data]);
  const newsRecommendations = mapNewsRecommendations(server.news?.data);
  const news = { articles: newsRecommendations, loading:server.newsLoading, available:server.news?.status === 'ready', retry:server.retry };
  const savedTotal = server.data?.saved_letters.data?.total ?? shelf.saved.length;
  const savedLetters = shelf.saved.flatMap(slug => { const letter=letters.find(item=>item.slug===slug); return letter ? [letter] : []; });
  const homeArchive={...archive,sentences:server.data?.recent_sentences.data?.items??[],loading:server.loading,failed:!!server.error||server.data?.recent_sentences.status==='error',retry:server.retry};
  const toggleSaved = (slug: string) => { void shelf.toggleSaved(slug); };
  const busy = server.loading || !shelf.ready || !follow.ready;
  const authRequired = shelf.authRequired || follow.authRequired || server.authRequired;
  useEffect(() => {
    if (!authRequired || authRedirectStarted.current) return;
    authRedirectStarted.current = true;
    rememberReturnTo(window.location.pathname + window.location.search + window.location.hash);
    void logout().finally(() => router.replace('/login'));
  }, [authRequired, logout, router]);
  const topCategory = profile.categories[0]?.label;
  const todayLine = busy ? '오늘의 읽을거리를 고르고 있어요' : recommended.length ? `${topCategory ? topCategory + ' 소식을 포함해 ' : ''}새 레터 ${recommended.length}편이 있어요` : '오늘도 천천히 읽어 볼까요';
  if (authRequired) return <ArticlePageShell><p role="status">로그인이 만료됐어요. 로그인 화면으로 이동합니다.</p></ArticlePageShell>;


  return (
    <ArticlePageShell>
      <style>{MY_LENS_CSS + SCRAPBOOK_CSS + LEAD_BASIS_CSS}</style>
      <main id="main-content" tabIndex={-1} className="ml-page">
        <header className="ml-intro">
          <div><p className="ml-greeting">나의 LENS · {new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' })}</p><h1>{user?.name ? `${user.name}님, ` : ''}{todayLine}<span className="ml-title-dot" aria-hidden /></h1></div>
        </header>

        <nav className="ml-page-nav" aria-label="나의 LENS 메뉴">{([
          { key: 'home', label: '홈', href: '/my-lens' },
          { key: 'archive', label: '내 서랍', href: '/my-lens?tab=archive' },
        ] as const).map((item) => <Link key={item.key} href={item.href} className={tab === item.key ? 'ml-nav-current' : undefined} aria-current={tab === item.key ? 'page' : undefined}>{item.label}</Link>)}</nav>

        {needsShelf && <LetterShelfStatus shelf={shelf} />}
        {follow.error && <p role="alert" className="ml-helper">{follow.error} <button type="button" onClick={follow.retry}>팔로우 다시 불러오기</button></p>}
        {server.error && <p role="alert" className="ml-helper">{server.error} <button type="button" onClick={server.retry}>대시보드 다시 불러오기</button></p>}
        <div className={`ml-layout${tab === 'archive' ? ' ml-layout-drawer' : ' ml-layout-single'}`}>
          <div className="ml-main">
            {tab === 'home' && <>
            <KnownAboutMe owner={user?.userId} categories={profile.categories} viewedNews={rawProfile?.viewed_news_count ?? 0} viewedLetters={rawProfile?.viewed_letter_count ?? 0} followedCount={follow.ready && follow.available ? follow.ids.length : null} loading={server.loading} available={server.data?.profile.status === 'ready'} />
            <section id="ml-today" className="ml2-today" aria-labelledby="ml-today-title" aria-busy={busy}>
              <header className="ml2-head"><h2 id="ml-today-title">오늘 읽을 것</h2></header>
              <div className="ml2-today-grid">
                <div className="ml2-lead">
                  {busy ? <p className="ml-helper" role="status">나에게 맞는 레터를 불러오고 있어요.</p> : recommended.length ? <>
                    <DashboardLetter letter={recommended[0]} featured saved={shelf.isSaved(recommended[0].slug)} onSave={() => toggleSaved(recommended[0].slug)} />
                    <LeadBasis slug={recommended[0].slug} />
                    {recommended.length > 1 && <ul className="ml2-more">{recommended.slice(1, 4).map(letter => <li key={letter.slug}><Link href={`/letter/${encodeURIComponent(letter.slug)}`} prefetch={false}>{letter.title}</Link><button type="button" className="ml2-mark" aria-pressed={shelf.isSaved(letter.slug)} aria-label={`${letter.title} ${shelf.isSaved(letter.slug) ? '스크랩 빼기' : '스크랩'}`} onClick={() => toggleSaved(letter.slug)}>{shelf.isSaved(letter.slug) ? '스크랩됨' : '스크랩'}</button></li>)}</ul>}
                  </> : <div className="ml2-empty"><BookOpen size={22} aria-hidden /><p>{server.data?.letters.status === 'error' ? '레터를 불러오지 못했어요.' : '아직 새 레터가 없어요.'}</p>{server.data?.letters.status === 'error' ? <button className="ml-text-link" onClick={server.retry}>다시 불러오기</button> : <Link className="ml-text-link" href="/letter">레터 둘러보기</Link>}</div>}
                </div>
                <PersonalNews recommendations={newsRecommendations} loading={news.loading} available={news.available} historyAvailable={server.data?.profile.status === 'ready'} unmatched={rawProfile?.coverage.legacy_unmatched ?? 0} onRetry={news.retry} />
              </div>
            </section>

            <section id="ml-saved" className="ml2-scrap" aria-labelledby="ml-saved-title">
              <header className="ml2-head"><h2 id="ml-saved-title">스크랩북 <span className="ml-heading-count">{shelf.ready ? savedTotal : ''}</span></h2><Link href="/my-lens?tab=archive" className="ml-text-link ml2-all">내 서랍에서 전체 보기 <ChevronRight size={14} /></Link></header>
              <Scrapbook letters={savedLetters} loading={data.loading || !shelf.ready} failed={shelf.ready && !shelf.available} onRetry={shelf.retry} onRemove={toggleSaved} archive={homeArchive} articles={news.articles} allLetters={letters} />
            </section>

            <section className="ml2-editors" aria-labelledby="ml-editors-title">
              <h2 id="ml-editors-title" className="ml2-sub">팔로우한 에디터 <span className="ml-heading-count">{follow.ready ? follow.ids.length : '·'}</span></h2>
              {!follow.ready ? <p className="ml-helper" role="status">불러오는 중</p> : !follow.available ? <p className="ml-helper">에디터 목록을 불러오지 못했어요.</p> : <div className="ml2-editor-row">
                {follow.followed.map((editor) => <Link key={editor.id} href={`/letter/editors/${editor.id}`} className="ml2-editor">{editor.image && <Image src={editor.image} alt="" width={30} height={30} />}<span>{editor.name}</span></Link>)}
                {follow.items.filter(item => item.active && !follow.followed.some(editor => editor.id === item.id)).map(item => <span key={item.id} className="ml2-editor"><Link href={item.href}>{item.name}</Link> <button type="button" disabled={follow.pending} onClick={() => void follow.toggle(item.id)}>해제</button></span>)}
                {follow.items.filter(item => !item.active).map(item => <span key={item.id} className="ml2-editor ml2-editor-off">{item.name} · 활동 중지 <button type="button" disabled={follow.pending} onClick={() => void follow.toggle(item.id)}>해제</button></span>)}
                <Link href="/letter" className="ml-text-link">{follow.followed.length ? '다른 에디터' : '에디터 찾아보기'} <ArrowUpRight size={14} /></Link>
              </div>}
            </section>
            </>}
            {tab === 'archive' && <><BrowserBookmarksImport owner={user!.userId} letters={letters} onImported={()=>{shelf.retry();server.retry();}} /><DrawerPanel key={`${archive.owner ?? 'browser'}:${params.get('kind')}`} initialFilter={params.get('kind') === 'letters' ? 'letters' : params.get('kind') === 'articles' ? 'articles' : 'sentences'} articleShelf={articleShelf} archive={archive} articles={news.articles} letters={letters} savedSlugs={shelf.saved} lettersLoading={data.loading || !shelf.ready} lettersFailed={!shelf.available} retryLetters={()=>{data.retry();shelf.retry();}} onSave={toggleSaved} /></>}
          </div>

        </div>
        <footer className="ml-footer"><span>AI LENS</span><p>나의 관심을 따라, 뉴스 너머의 맥락까지.</p></footer>
      </main>
    </ArticlePageShell>
  );
}

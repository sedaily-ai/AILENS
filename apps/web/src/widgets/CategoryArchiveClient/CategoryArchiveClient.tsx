'use client';

// 경제 버티컬 카테고리(증시/부동산/산업/금융·정책/국제) 아카이브. ColumnListClient.tsx와 같은 패턴(Header+ArchiveHeader+ArchiveList)을 쓰며,
// 카테고리마다 페이지 구조가 같고 설정값만 달라 하나의 클라이언트 컴포넌트로 공유한다. 형식(kind)과 무관하게 category(주제) 하나로만 필터링한다.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Header } from '@/widgets/Header';
import { SearchOverlay } from '@/shared/ui/search/SearchOverlay';
import { ArchiveList } from '@/shared/ui/list/ArchiveList';
import { ListPagination } from '@/shared/ui/list/ListPagination';
import { CategoryLead, CategoryCards } from '@/shared/ui/list/CategoryLead';
import { DateRangeFilter } from '@/shared/ui/list/DateRangeFilter';
import { kstTodayStr } from '@/shared/lib/date/date';
import { HomeSideBar } from '@/widgets/HomeSideBar';
import { buildHeaderTabs, type HeaderTabKey } from '@/shared/lib/headerTabs';
import { categoryPagePath, CATEGORY_SIZES, type CategoryPageData } from '@/shared/lib/content/categoryPage';
import type { EconCategoryConfig } from '@ailens/domain';
import { econSubcategoriesFor } from '@ailens/domain';
import { categoryArchiveHref, readCategoryArchiveState, type CategoryArchiveState } from './categoryArchiveUrl';
const URL_CHANGE = 'ailens:category-url';
const locationSnapshot = () => window.location.pathname + window.location.search + window.location.hash;
function subscribeLocation(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  window.addEventListener(URL_CHANGE, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(URL_CHANGE, onChange);
  };
}

function dateHeaderText(iso: string): string {
  const [y, m, d] = iso.split('-').map((n) => parseInt(n, 10));
  return y && m && d ? `${y}년 ${m}월 ${d}일` : iso;
}

export function CategoryArchiveClient({
  config,
  tabKey,
  initialData,
  initialPage = 1,
}: {
  config: EconCategoryConfig;
  tabKey: HeaderTabKey;
  initialData: CategoryPageData;
  /** /{category}/page/[n] 라우트가 넘기는 초기 페이지. */
  initialPage?: number;
}) {
  const [showSearch, setShowSearch] = useState(false);
  const [result, setResult] = useState({ data: initialData, path: categoryPagePath(config.slug, {
    page: initialPage, activeSub: 'all', pageSize: 20, dateRange: null,
  }) });
  const [failedPath, setFailedPath] = useState('');
  const [retry, setRetry] = useState(0);
  const basePath = `/${config.slug}`;
  // 서버 HTML은 기존 기본 목록을 유지하고, hydration 뒤에는 URL을 단일 상태로 사용한다.
  const location = useSyncExternalStore(subscribeLocation, locationSnapshot, () => initialPage > 1 ? `${basePath}/page/${initialPage}` : basePath);
  const state = readCategoryArchiveState(location, basePath, econSubcategoriesFor(config.slug));
  const { activeSub, dateRange } = state;
  const [today] = useState(() => kstTodayStr());
  const hrefFor = (patch: Partial<CategoryArchiveState>) => categoryArchiveHref(location, basePath, { ...state, ...patch });
  const updateLocation = (patch: Partial<CategoryArchiveState>) => {
    const href = hrefFor(patch);
    if (href === locationSnapshot()) return;
    window.history.pushState(null, '', href);
    window.dispatchEvent(new Event(URL_CHANGE));
  };

  const path = categoryPagePath(config.slug, state);
  useEffect(() => {
    const controller = new AbortController();
    void fetch(path, { signal: controller.signal })
      .then(async res => {
        if (!res.ok) throw new Error(String(res.status));
        const data: CategoryPageData = await res.json();
        if (!Array.isArray(data.items)) throw new Error('Missing category items');
        if (!controller.signal.aborted) {
          setResult({ data, path });
          setFailedPath('');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailedPath(path);
      });
    return () => controller.abort();
  }, [path, retry]);

  const { items: pageItems, featured, railItems, subTabValues, currentPage, totalPages, totalCount } = result.data;
  const { pageSize } = state;
  const showLead = featured.length > 0;
  const showCards = featured.length === 4;
  const showDateRow = !!dateRange || activeSub !== 'all' || subTabValues.length === 0;
  const headDate = pageItems[0]?.date ?? '';
  const railHeading = `${activeSub === 'all' ? config.label : activeSub} 최신 글`;

  const dateRow = (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '0 0 4px', minHeight: 44 }}>
      <span style={{ fontSize: 'clamp(15px, 2.2vw, 16.5px)', fontWeight: 700, letterSpacing: '-0.01em', color: 'var(--lens-secondary, #374151)' }}>{headDate ? dateHeaderText(headDate) : ''}</span>
      <DateRangeFilter
        value={dateRange}
        today={today}
        onChange={(v) => {
          updateLocation({ dateRange: v, page: 1 });
        }}
      />
    </div>
  );

  return (
    <div className="min-h-screen bg-white">
      <Header searchOpen={showSearch} onSearch={() => setShowSearch((open) => !open)} tabs={buildHeaderTabs(tabKey)} frosted />
      <SearchOverlay open={showSearch} onClose={() => setShowSearch(false)} />

      <div className="mx-auto" style={{ maxWidth: 1320, padding: 'clamp(8px, 2vw, 16px) clamp(24px, 3.5vw, 44px) 0' }}>
        {/* 영문판처럼 헤더 블록(큰 제목·밑줄·안내 문구) 없이 탭 줄만 둔다. 제목은 검색·스크린리더용으로만 남긴다. */}
        <h1 className="sr-only">{config.label}</h1>
        {(
          <div className="flex items-center" style={{ gap: 6, borderBottom: '1px solid #d3d6db', flexWrap: 'wrap', marginTop: 10 }}>
            {['all', ...subTabValues].map((key) => {
              const active = activeSub === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    updateLocation({ activeSub: key, page: 1 });
                  }}
                  style={{
                    padding: '10px 12px',
                    marginBottom: -1,
                    fontSize: 14.5,
                    fontWeight: active ? 700 : 500,
                    color: active ? 'var(--lens-ink, #111827)' : 'var(--lens-muted, #6b7280)',
                    background: 'none',
                    border: 'none',
                    borderBottom: active ? '3px solid #5b8def' : '3px solid transparent',
                    borderRadius: '2px 2px 0 0',
                    transition: 'color .15s ease, border-color .15s ease',
                    cursor: 'pointer',
                  }}
                >
                  {key === 'all' ? '전체' : key}
                </button>
              );
            })}
          </div>
        )}

        {showLead && <CategoryLead lead={featured[0]} />}

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px]" style={{ columnGap: 40, paddingTop: 24 }}>
          <main style={{ padding: '0 0 80px' }}>
            {/* 날짜 줄은 하위 탭에서만 보인다("전체(홈)"에서는 어색하고 영문판 편집형 홈에도 날짜 버튼이 없다). */}
            {showCards && <CategoryCards items={featured.slice(1, 4)} />}
            {showDateRow && dateRow}
            {failedPath === path ? (
              <p role="status">목록을 갱신하지 못해 이전 목록을 표시하고 있어요. <button type="button" onClick={() => {
                setFailedPath('');
                setRetry(n => n + 1);
              }}>다시 시도</button></p>
            ) : result.path !== path && <p role="status">목록을 불러오고 있어요.</p>}
            <ArchiveList
              items={pageItems}
              skipFirstDate={showDateRow ? headDate : undefined}
              emptyLabel={dateRange ? '이 기간에 발행된 글이 없어요. 기간을 넓혀 보세요.' : `아직 ${activeSub === 'all' ? config.label : activeSub} 글이 없어요.`}
            />
            <ListPagination
              currentPage={currentPage}
              totalPages={totalPages}
              pageHref={page => hrefFor({ page })}
              isCustomSize={pageSize !== 20}
              onPageChange={page => updateLocation({ page })}
              pageSize={pageSize}
              pageSizeOptions={CATEGORY_SIZES}
              onPageSizeChange={pageSize => updateLocation({ pageSize, page: 1 })}
              accentColor="#1f2937"
              totalCount={totalCount}
            />
          </main>

          <HomeSideBar className="hidden lg:block" railHeading={railHeading} railItems={railItems} />
        </div>
      </div>
    </div>
  );
}

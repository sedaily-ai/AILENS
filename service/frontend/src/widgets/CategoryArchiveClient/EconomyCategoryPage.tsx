import type { Metadata } from 'next';
import { fetchCategoryItems } from '@/shared/lib/content/categoryItems';
import { buildCategoryPage } from '@/shared/lib/content/categoryPage';
import { buildCategoryMetadata, buildCategoryPageNMetadata, buildCategoryJsonLd } from '@/shared/lib/seo/meta/buildCategoryPageMeta';
import { CategoryArchiveClient } from './CategoryArchiveClient';
import { ECON_CATEGORIES } from '@ailens/domain';
import type { HeaderTabKey } from '@/shared/lib/headerTabs';

// 카테고리 아카이브(증시/부동산/산업/금융·정책/국제/문화)는 fetch→filter→JSON-LD→렌더 로직이 같고 slug만 다르다.
// 각 page.tsx는 slug 하나만 넘기는 얇은 wrapper이고 본문은 여기서 공유한다.
function configFor(slug: string) {
  const config = ECON_CATEGORIES.find((c) => c.slug === slug);
  if (!config) {
    throw new Error(`economyCategoryPage: unknown slug "${slug}" — econCategories.ts에 없음`);
  }
  return config;
}

export function buildEconomyCategoryMetadata(slug: string, page = 1): Metadata {
  return page > 1 ? buildCategoryPageNMetadata(configFor(slug), page) : buildCategoryMetadata(configFor(slug));
}

export async function EconomyCategoryPage({ slug, page = 1 }: { slug: string; page?: number }) {
  const config = configFor(slug);
  const items = await fetchCategoryItems(config);
  const initialData = buildCategoryPage(config, items, { page, pageSize: 20, activeSub: 'all', dateRange: null });
  const jsonLd = buildCategoryJsonLd(config, [...initialData.featured, ...initialData.items], page);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <CategoryArchiveClient
        config={config}
        tabKey={slug as HeaderTabKey}
        key={`${slug}/${page}`}
        initialData={initialData}
        initialPage={page}
      />
    </>
  );
}

/**
 * /{slug}/page/[n]의 n 문자열 → 페이지 번호. n<=1 리다이렉트는 middleware.ts가 처리한다
 * (redirect()를 페이지에 두면 캐시 불가로 판정됨)이라 여기선 안전하게 1 이상으로만 맞춘다.
 *
 * 카테고리 라우트 파일(app/(economy)/{slug}/page.tsx, page/[n]/page.tsx) 공통 규칙 — 일부러 파일마다 둔 설정:
 * - `revalidate = 300`: CACHE_TTL_FALLBACK_SECONDS(cmsPostsApi.ts)와 같은 값. route segment config는 정적 분석돼
 *   import한 상수를 못 쓴다. 명시하지 않으면 빌드마다 s-maxage=31536000으로 굳거나(실측)
 *   generateMetadata 때문에 fully dynamic(no-store)이 된다.
 * - `[n]`의 `generateStaticParams() => []` + `dynamicParams = true`: 빌드 때는 아무것도 미리 만들지 않지만
 *   요청이 오면 렌더해 ISR로 캐시하게 하는 표준 패턴. 없으면 라우트 전체가 ƒ(동적) 처리돼 캐시가 안 걸린다.
 */
export function clampCategoryPage(raw: string): number {
  const parsed = parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 1 ? parsed : 1;
}

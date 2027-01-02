import { fetchDayArticles } from '@/shared/lib/api/timelineApi';
import { onlineHeadlines } from '@/shared/lib/content/onlineHeadlines';
import { kstTodayStr } from '@/shared/lib/date/date';
import { fetchHomeLiving } from '@/features/living-economy/server/feeds';
import { FeedPage } from "@/widgets/FeedPage";
import { fetchPaperDates, fetchLensPosts, fetchCmsPosts, toLensPreviewSummaries, withLetterLead } from "@/shared/lib/api/cmsPostsApi";
import { buildArchiveItems } from "@/shared/lib/content/archiveItems";
import { trimArchiveItemsForHome } from "@/shared/lib/content/homeFeedTrim";
import { homeEdition, type RestDay } from "@/shared/lib/content/homeEdition";
import type { CmsLens } from "@/shared/lib/api/cmsPostsApi";
import type { ArchiveItem } from "@/shared/lib/content/archiveItems";
import { loadEditorPicks, type DayCards, type EditorPicks } from "@/features/news-feed";
import type { LatestItem } from "@/features/news-feed";
import { buildLatestItems } from "./(content)/lens/lensListShared";
import { homeDayCards } from "@/widgets/TimemachinePage/journey/archiveSource";

interface HomeContentProps {
  living?: unknown;
  initialLensPosts: CmsLens[];
  initialArchiveItems: ArchiveItem[];
  dayCards: DayCards;
  paperDates: string[];
  restDay: RestDay | null;
  latest: LatestItem[];
  editorPicks: EditorPicks;
}

function HomeContent({
  living,
  initialLensPosts,
  initialArchiveItems,
  dayCards,
  paperDates,
  restDay,
  latest,
  editorPicks,
}: HomeContentProps) {
  return (
    <FeedPage
      living={living}
      initialLensPosts={initialLensPosts}
      initialArchiveItems={initialArchiveItems}
      dayCards={dayCards}
      paperDates={paperDates}
      restDay={restDay}
      latest={latest}
      editorPicks={editorPicks}
    />
  );
}

// 서버 컴포넌트 — 홈 피드가 렌더하는 섹션(지면 LensPreviewSection·최신 그리드)의 데이터를 서버에서 미리 가져온다.
// 웹툰·영상·오디오(home_player) 조회는 2026-12-21 뺐다 — 해당 구역은 12/16 홈 개편으로 없어져 쓰지 않았다.
// (옛 설명) 홈 피드가 렌더하는 섹션의 데이터를 서버에서 미리 가져와
// FeedPage → NewsFeedTab → 각 섹션까지 initialX prop으로 내려준다. 정적 HTML에 콘텐츠가 포함되어야 SEO에 유리하다.
// 나머지 섹션(NewsTimeMachineSection 등)은 의도된 mock/placeholder라 그대로 둔다.
// 최신 뉴스 히어로+그리드(LatestGridSection)는 fetchCmsPosts('letters', ...) + buildArchiveItems 한 번으로 최신순 슬라이스를 만든다.
// initialLensPosts(fetchLensPosts())는 이 히어로의 원본 데이터로 쓰인다(NewsFeedTab.tsx의 lensToHeroItem 참조).
//
// force-dynamic은 쓰지 않는다. 아래 fetch가 posts:* 태그로 캐시되므로 Next가 라우트를 정적/캐시로 취급하고,
// admin 발행 시 POST /api/revalidate가 revalidateTag()로 정확히 무효화하는 방식이 "클릭 즉시 이동"에 맞다.

export default async function HomePage() {
  const [
    initialLensPosts,
    letters,
    living,
    dayCards,
  ] = await Promise.all([
    // 홈은 최신 100건이면 충분하다(히어로 4지면 탭·카테고리 줄·최신 그리드가 최신 몇 건만 사용). 기본값 1000건은 홈 HTML에 약 1.8MB를 싣는다.
    // 100건은 LensPreviewSection의 클라이언트 조회와 같은 캐시 키(lens:100)다.
    fetchLensPosts(100),
    fetchCmsPosts('letters', undefined, 100),
    fetchHomeLiving(),
    homeDayCards(),
  ]);
  // "최신 뉴스" 그리드에도 lens("4가지 시선") 글을 섞는다. 그리드가 letters 채널만 보면 letters 발행이 뜸해질 때 그리드가 낡은 채로 남는다.
  // 히어로 캐러셀에서 제외하는 것은 화면에 항상 보이는 1번째(가장 최신) 슬라이드 1건뿐이다. 나머지를 통째로 빼면 신규 글이 적은 날 그리드에 쌓이지 않는다.
  // /lens 목록 페이지(LensListClient.tsx)도 같은 관례를 따른다.
  // 화면이 쓰는 건수(최신 그리드 8 + 카테고리 카드당 3)만 클라이언트로 보낸다(homeFeedTrim.ts 참조). 기사 링크는 서버 렌더 DOM에 있어 크롤러가 보는 구조는 같다.
  const initialArchiveItems = trimArchiveItemsForHome(
    buildArchiveItems(
      letters,
      [],
      [],
      initialLensPosts.slice(1),
      initialLensPosts,
    ),
  );

  // LensPreviewSection은 포맷당 question 한 줄만 쓰므로 4포맷 전체 본문 대신 축약본만 직렬화한다(cmsPostsApi.ts의 toLensPreviewSummaries() 참조).
  // buildArchiveItems()가 필요한 필드를 이미 별도 ArchiveItem[]로 만들어 두므로 축약해도 그 결과엔 영향이 없다.
  // 지면 탭 4개가 쓰는 최대 16건만 보낸다(homeFeedTrim.ts 참조).
  // 신문이 없는 날은 최근 지면에서 다시 고른다(homeEdition.ts).
  const edition = homeEdition(initialLensPosts);
  const today = kstTodayStr();
  const lastPaper = initialLensPosts.filter(p => p.paper_section).reduce((last, p) => p.date > last ? p.date : last, '');
  const [lensPreviewPosts, editorPicks, online, dates] = await Promise.all([
    withLetterLead(toLensPreviewSummaries(edition.posts), { brief: true }),
    loadEditorPicks(initialLensPosts),
    lastPaper && lastPaper < today && !initialLensPosts.some(p => p.date === today)
      ? fetchDayArticles(today).then(rows => onlineHeadlines(rows, today))
      : [],
    fetchPaperDates().catch(() => []),
  ]);

  const paperDates = [...new Set([...dates, ...initialLensPosts.filter(p => p.paper_section).map(p => p.date)])].sort().reverse();
  return (
    <HomeContent
      living={living}
      paperDates={paperDates}
      initialLensPosts={lensPreviewPosts}
      initialArchiveItems={initialArchiveItems}
      dayCards={dayCards}
      restDay={online.length ? { day: today, paper: lastPaper, fresh: false, online } : edition.rest}
      latest={buildLatestItems(initialLensPosts, 5)}
      editorPicks={editorPicks}
    />
  );
}

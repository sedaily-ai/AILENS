/**
 * CMS 공개 글 API client.
 *
 * GET /api/v2/posts?channel=&date=
 * (backend/v2/handlers/cms_posts_public.py 와 1:1 — envelope 없음)
 *
 * 실패해도 throw 하지 않는다 — 이 API 가 죽어도 기존 레터는 그대로 보여야 한다
 * (spec §8 fail-open). 호출부는 빈 배열만 다루면 된다.
 */
import { homeBrief } from '@/shared/lib/content/homeBrief';
import { lensHasMedia } from '@/shared/constants/lensPerspectives';
import { validPanel } from '@/shared/lib/content/letterPanel';
import { plainMarks } from '@/shared/lib/content/plainMarks';
import { stripMarks } from '@ailens/domain';
import { CMS_API_URL } from '@/shared/config/apiClient';
import type { CmsChannel, CmsLetter, CmsWebtoon, CmsVideo, CmsLens } from "./cmsPostTypes";
// 진행 중 요청 묶기(in-flight coalescing). 같은 파라미터의 요청이 진행 중인 동안만 Promise를 공유하고,
// 응답이 오면 즉시 캐시에서 지운다. 시간 기반 캐시가 아니므로 admin 발행/수정/삭제가 항상 즉시 반영된다.
const requestCache = new Map<string, Promise<unknown>>();

function cached<T>(key: string, run: () => Promise<T>): Promise<T> {
  const inFlight = requestCache.get(key);
  if (inFlight) return inFlight as Promise<T>;

  const p = run().finally(() => requestCache.delete(key));
  requestCache.set(key, p);
  return p;
}

// 캐시 정책: 태그 캐시(revalidateTag)를 사용한다. 무효화는 두 번째 인자('max') 없이 revalidateTag(tag)만 호출한다
// (service/frontend/src/app/api/revalidate/route.ts). 'max'는 즉시 무효화가 아니라 cache-life 프로파일
// (stale 5분 / revalidate 30일 / expire 영구) 이름이라 태그 캐시가 최대 30일로 재고정된다.
// admin이 글을 발행/수정/삭제/발행취소할 때마다(admin/backend/shared/notify.py → routes/posts.py) 이 webhook이 호출되어
// 캐시 항목이 즉시 stale 처리되고, 그 사이 방문자는 EC2→API 왕복 없이 캐시된 응답을 받는다.
// [slug] page.tsx의 `export const revalidate`가 이 값을 그대로 참조하도록 export한다
// (라우트 레벨 선언과 fetch 레벨 안전망의 숫자 분기 방지).
const CACHE_TTL_FALLBACK_SECONDS = 300; // 웹훅이 유실돼도 5분 뒤 자동 갱신하는 안전망.

// 이 파일의 함수는 서버 컴포넌트(SSR)뿐 아니라 다수의 'use client' 컴포넌트가 useEffect로 브라우저에서도 호출한다.
// `cache: 'force-cache'` + `next.tags`는 SSR 중에만 해석되며, 브라우저 fetch()에서는 `next.tags`가 무시되고
// `force-cache`만 남아 /api/revalidate가 무효화할 수 없는 브라우저 HTTP 캐시가 켜진다.
// 따라서 브라우저 호출은 no-store로 캐시를 끄고, 서버(SSR) 호출에서만 태그 캐시를 쓴다.
/** 단건 글 — 제목·질문·용어는 화면 밖(탭 제목·대체 글)에도 쓰여 강조 기호를 떼고, 본문·캡션·대본은 화면이 굵게 풀도록 그대로 둔다. */
function plainTitles(post: CmsLens): CmsLens {
  return {
    ...post, headline: stripMarks(post.headline ?? ''),
    lenses: (post.lenses ?? []).map((l) => ({ ...l, question: stripMarks(l.question ?? ''), ...(l.keywords && { keywords: plainMarks(l.keywords) }) })),
  };
}

function cacheOpts(tag: string): RequestInit {
  if (typeof window !== 'undefined') {
    return { cache: 'no-store' };
  }
  return { cache: 'force-cache', next: { tags: [tag], revalidate: CACHE_TTL_FALLBACK_SECONDS } };
}

export async function fetchCmsPosts(
  channel: CmsChannel,
  date?: string,
  limit?: number,
): Promise<CmsLetter[]> {
  return cached(`posts|${channel}|${date ?? ''}|${limit ?? ''}`, async () => {
    try {
      const qs = new URLSearchParams({ channel });
      if (date) qs.set('date', date);
      if (limit) qs.set('limit', String(limit));
      const res = await fetch(`${CMS_API_URL}/api/v2/posts?${qs}`, cacheOpts(`posts:${channel}`));
      if (!res.ok) return [];
      const data = (await res.json()) as { posts?: CmsLetter[] };
      return plainMarks(data.posts ?? []);
    } catch {
      return [];
    }
  });
}

// trend_card 채널은 백엔드 _VALID_CHANNELS에서 제거되었다. 호출부가 여전히 CmsTrendCard[] 형태를 기대하므로
// 시그니처는 유지하고 요청 없이 빈 배열을 돌려준다.

export async function fetchWebtoons(): Promise<CmsWebtoon[]> {
  return cached('webtoon', async () => {
    try {
      // limit=1000: 발행량 증가로 100건 상한에서 오래된 회차가 목록에서 사라졌다. 백엔드는 1000건까지 DB 읽기 비용 증가 없이
      // 지원한다(cms_posts_public.py: 항상 전체를 읽은 뒤 슬라이스).
      const res = await fetch(`${CMS_API_URL}/api/v2/posts?channel=webtoon&limit=1000`, cacheOpts('posts:webtoon'));
      if (!res.ok) return [];
      const data = (await res.json()) as { posts?: CmsWebtoon[] };
      return plainMarks(data.posts ?? []);
    } catch {
      return [];
    }
  });
}

export async function fetchWebtoonBySlug(slug: string): Promise<CmsWebtoon | null> {
  try {
    const res = await fetch(`${CMS_API_URL}/api/v2/posts/${encodeURIComponent(slug)}?channel=webtoon`, cacheOpts('posts:webtoon'));
    if (!res.ok) return null;
    const data = (await res.json()) as { post?: CmsWebtoon };
    return data.post ?? null;
  } catch {
    return null;
  }
}

export async function fetchVideos(): Promise<CmsVideo[]> {
  return cached('video', async () => {
    try {
      // limit=1000: fetchWebtoons()와 같은 이유.
      const res = await fetch(`${CMS_API_URL}/api/v2/posts?channel=video&limit=1000`, cacheOpts('posts:video'));
      if (!res.ok) return [];
      const data = (await res.json()) as { posts?: CmsVideo[] };
      return plainMarks(data.posts ?? []);
    } catch {
      return [];
    }
  });
}

// 홈 "오늘의 이슈, 4가지 시선"(LensPreviewSection) 전용 축약본. 이 컴포넌트는 포맷당 question 한 줄만 쓰므로
// 본문(bullets·paragraphs·transcript 등)을 initialItems로 직렬화하지 않는다(홈 HTML 크기 축소).
// buildArchiveItems()는 lenses[]를 읽지 않으므로 영향이 없다(archiveItems.ts 참조).
// 2026-12-16 — 지면을 실제 신문처럼 본문 글로 채우기 위해 레터 형식의 bullets(핵심 문장)만 앞부분 900자까지 남긴다(기사당 약 2.7KB).
// 목록 API는 축약판(label/question/bullets)만 주므로 paragraphs는 여기 없다(cms_posts_shaping.py shape_lens_summary).
const PREVIEW_BODY_MAX_CHARS = 900;
function trimBullets(bullets: string[] | undefined): string[] {
  const out: string[] = [];
  let used = 0;
  for (const b of bullets ?? []) {
    if (used >= PREVIEW_BODY_MAX_CHARS) break;
    out.push(b);
    used += b.length;
  }
  return out;
}
export function toLensPreviewSummaries(lenses: CmsLens[]): CmsLens[] {
  return lenses.map((l) => ({
    ...l,
    lenses: (l.lenses ?? []).map((f) => ({
      label: f.label,
      question: f.question,
      bullets: f.format === 'letter' || f.label === '레터' ? trimBullets(f.bullets) : [],
    })),
  }));
}

// 서버의 큰 목록은 Next 태그 캐시에 압축 상태로, 프로세스 메모리에 펼친 상태로 보관한다.
// 발행 웹훅은 메모리의 보관본을 지우지 않고 오래됨으로 표시한다. 첫 방문만 응답을 기다리고
// 이후에는 갱신 중이거나 API가 실패해도 이전 목록을 계속 보여 준다.
const BIG_LIST_MIN = 200;
const lensListMemo = new Map<number, { at: number; posts: CmsLens[] }>();
/** 상세 렌더 시간 로그용 — 지금 보관본 상태(없음·신선·오래됨). */
export function lensListMemoState(limit: number = 1000): 'empty' | 'fresh' | 'stale' {
  const hit = lensListMemo.get(limit);
  if (!hit) return 'empty';
  return Date.now() - hit.at < CACHE_TTL_FALLBACK_SECONDS * 1000 ? 'fresh' : 'stale';
}
export function markLensListMemoStale(): void {
  for (const entry of lensListMemo.values()) entry.at = 0;
  for (const entry of allMemo.values()) entry.at = 0;
}

function refreshLensListMemo(limit: number): Promise<CmsLens[]> {
  return cached(`lens:refresh:${limit}`, () => rebuildLensList(limit));
}

async function rebuildLensList(limit: number): Promise<CmsLens[]> {
  const fresh = await fetchLensPostsFromApi(limit); // 같은 limit 동시 요청은 cached()가 하나로 묶는다.
  if (fresh.length > 0) {
    lensListMemo.set(limit, { at: Date.now(), posts: fresh });
    console.info(JSON.stringify({ event: 'web-cache', list: 'lens', limit, rows: fresh.length, keys: lensListMemo.size }));
    return fresh;
  }
  return lensListMemo.get(limit)?.posts ?? fresh;
}

export async function fetchLensPosts(limit: number = 1000): Promise<CmsLens[]> {
  const server = typeof window === 'undefined';
  if (server && limit >= BIG_LIST_MIN) {
    const hit = lensListMemo.get(limit);
    if (!hit) return refreshLensListMemo(limit);
    if (Date.now() - hit.at >= CACHE_TTL_FALLBACK_SECONDS * 1000) {
      void refreshLensListMemo(limit).catch((e) => console.warn('[lens-list] 뒤에서 갱신 실패, 보관본 유지', e));
    }
    return hit.posts;
  }
  return fetchLensPostsFromApi(limit);
}

async function fetchLensPostsFromApi(limit: number): Promise<CmsLens[]> {
  return cached(`lens:${limit}`, async () => {
    const url = `${CMS_API_URL}/api/v2/posts?channel=lens&limit=${limit}`;
    const packed = typeof window === 'undefined' && limit >= BIG_LIST_MIN;
    // 이 fetch가 간헐적으로 실패해 빈 배열이 조용히 반환되면 홈 히어로가 통째로 사라진다.
    // 재시도 1회와 실패 로그로 일시적 실패의 영향을 줄이고 원인을 CloudWatch에서 추적할 수 있게 한다.
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        // 구버전 CMS는 옵션을 무시하고 JSON을 반환한다. 압축 응답이 손상돼도 원래 경로로 한 번 재시도한다.
        const target = packed && attempt === 1 ? `${url}&packed=gzip` : url;
        const res = await fetch(target, cacheOpts('posts:lens'));
        if (!res.ok) {
          console.error(`fetchLensPosts: HTTP ${res.status} (attempt ${attempt}/2)`);
          continue;
        }
        const response = res.headers.get('content-type')?.split(';')[0] === 'application/gzip' && res.body
          ? new Response(res.body.pipeThrough(new DecompressionStream('gzip')))
          : res;
        const data = (await response.json()) as { posts?: CmsLens[] };
        if (!Array.isArray(data.posts)) throw new Error('Invalid CMS lens list');
        return plainMarks(data.posts);
      } catch (e) {
        console.error(`fetchLensPosts: fetch threw (attempt ${attempt}/2):`, e);
      }
    }
    return [];
  });
}

/** 특정 날짜(KST)에 발행된 글 목록 — 채널별 1,000건 상한 밖 과거 글을 이어 받는 데 쓴다(lens·webtoon·video 공통). */
async function fetchChannelOnDate<T>(channel: 'lens' | 'webtoon' | 'video', date: string): Promise<T[]> {
  return cached(`${channel}:date:${date}`, async () => {
    try {
      const res = await fetch(`${CMS_API_URL}/api/v2/posts?channel=${channel}&date=${date}&limit=1000`, cacheOpts(`posts:${channel}`));
      if (!res.ok) return [];
      const data = (await res.json()) as { posts?: T[] };
      return plainMarks(data.posts ?? []);
    } catch {
      return [];
    }
  });
}

function shiftDay(date: string, delta: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/**
 * 최신 1,000건 상한 밖 과거 글 이어 받기(sitemap 전용).
 *
 * 목록 API는 채널당 최신 1,000건에서 잘린다(offset·cursor 없음, 다음 페이지는 `date=` 조회뿐).
 * 상한에 닿았을 때만 가장 오래된 날짜(그날은 중간에 잘렸을 수 있어 다시 포함)부터 6일씩 병렬로 거슬러 내려가며 받는다.
 * 연속으로 비는 날이 20일 이어지거나 서비스 시작 전(2026-07-01)이면 멈춘다.
 * 카테고리·/lens 목록·이전/다음 이동은 여전히 최신 1,000건 기준이다(HTML 크기 때문).
 */
async function extendBeyondCap<T extends { id: string; date: string }>(channel: 'lens' | 'webtoon' | 'video', recent: T[]): Promise<T[]> {
  if (recent.length < 1000) return recent;
  const byId = new Map(recent.map((p) => [p.id, p]));
  let day = recent.reduce((m, p) => (p.date < m ? p.date : m), recent[0].date);
  let emptyRun = 0;
  while (day >= '2026-07-01' && emptyRun < 20) {
    const batchDays = Array.from({ length: 6 }, (_, i) => shiftDay(day, -i));
    const batches = await Promise.all(batchDays.map((d) => fetchChannelOnDate<T>(channel, d)));
    for (const posts of batches) {
      if (posts.length === 0) emptyRun += 1;
      else emptyRun = 0;
      for (const p of posts) if (!byId.has(p.id)) byId.set(p.id, p);
    }
    day = shiftDay(day, -6);
  }
  return [...byId.values()];
}

/** 특정 날짜(KST) lens 글. "지난 지면" 페이지(/paper/[date])용. */
export async function fetchLensPostsOnDate(date: string): Promise<CmsLens[]> {
  return fetchChannelOnDate<CmsLens>('lens', date);
}

/** 홈 지면 탭이 쓰는 paper_section 값 — features/news-feed LensPreviewSection의 SECTIONS와 같은 값(그쪽이 이 값으로 탭별 기사를 거른다). */
export const PAPER_SECTION_VALUES = ['전체', '증권', '산업', '시그널'] as const;

/**
 * 지면이 편성된 날짜 목록(최신순, YYYY-MM-DD). 4개 지면 중 하나라도 기사가 있는 날이며 최신 1,000건 안에서 구한다.
 * 기사가 쌓여 2026-11 기준 10/20 이전 날짜는 이 목록에 없다(CMS API 상한 1,000건). 지면 상세(/paper/[date])는
 * 이 목록에 기대지 않고 그날 기사로 판정한다. 사이트맵·지면 목록의 옛 날짜는 CMS에 날짜 목록 API가 생기면 보완.
 */
export async function fetchPaperDates(): Promise<string[]> {
  // 지면 달력은 포맷 본문이 없는 기사 카드에서 날짜만 뽑는다.
  const now = Date.now();
  if (paperDatesMemo && now - paperDatesMemo.at < CACHE_TTL_FALLBACK_SECONDS * 1000) return paperDatesMemo.dates;
  if (paperDatesInFlight) return paperDatesInFlight;
  paperDatesInFlight = (async () => {
    const posts = await fetchLensCards();
    const sections = new Set<string>(PAPER_SECTION_VALUES);
    const dates = new Set<string>();
    for (const p of posts) {
      if (p.paper_section && sections.has(p.paper_section)) dates.add(p.date);
    }
    const list = [...dates].sort().reverse();
    // 빈 결과(API 일시 실패)는 보관하지 않는다 — 다음 요청이 바로 다시 시도한다.
    if (list.length > 0) paperDatesMemo = { at: Date.now(), dates: list };
    return list;
  })().finally(() => {
    paperDatesInFlight = null;
  });
  return paperDatesInFlight;
}
let paperDatesMemo: { at: number; dates: string[] } | null = null;
let paperDatesInFlight: Promise<string[]> | null = null;

// 상한(1,000건) 밖 과거 글까지 이어 받는 전체 목록은 날짜별 호출이 수십 번이라 사이트맵·검색 색인이 요청마다 다시 만들면 오리진을 압박한다.
// 서버 메모리에 5분 보관하고(실패한 빈 결과는 보관하지 않는다) webhook이 markLensListMemoStale()로 "오래됨" 표시한다.
// lensListMemo와 같은 방식으로, 오래된 보관본은 바로 돌려주고 뒤에서 새로 만든다(같은 key는 한 번만 만든다).
const allMemo = new Map<string, { at: number; posts: unknown[] }>();
const allMemoBuilding = new Map<string, Promise<unknown[]>>();
function rebuildAll<T extends { id: string; date: string }>(key: 'lens' | 'video', build: () => Promise<T[]>): Promise<T[]> {
  const inFlight = allMemoBuilding.get(key);
  if (inFlight) return inFlight as Promise<T[]>;
  const p = build()
    .then((fresh) => {
      if (fresh.length > 0) {
        allMemo.set(key, { at: Date.now(), posts: fresh });
        console.info(JSON.stringify({ event: 'web-cache', list: 'all-' + key, rows: fresh.length, keys: allMemo.size }));
      }
      return fresh.length > 0 ? fresh : ((allMemo.get(key)?.posts as T[] | undefined) ?? fresh);
    })
    .finally(() => allMemoBuilding.delete(key));
  allMemoBuilding.set(key, p);
  return p;
}
async function memoAll<T extends { id: string; date: string }>(key: 'lens' | 'video', build: () => Promise<T[]>): Promise<T[]> {
  if (typeof window !== 'undefined') return build();
  const hit = allMemo.get(key);
  if (!hit) return rebuildAll(key, build);
  if (Date.now() - hit.at >= CACHE_TTL_FALLBACK_SECONDS * 1000) {
    void rebuildAll(key, build).catch((e) => console.warn(`[all-${key}] 뒤에서 갱신 실패, 보관본 유지`, e));
  }
  return hit.posts as T[];
}

export async function fetchAllLensPosts(): Promise<CmsLens[]> {
  return memoAll('lens', async () => {
    // 전체 목록 자체가 이전 결과를 제공한다. 갱신 작업까지 오래된 최신 목록을 쓰면
    // 웹훅 직전의 사이트맵이 다시 5분 동안 신선한 것으로 기록된다.
    const latest = typeof window === 'undefined' && lensListMemoState() === 'stale'
      ? await refreshLensListMemo(1000)
      : await fetchLensPosts(1000);
    // 최신 목록 조회 실패 시 refreshLensListMemo는 이전 데이터를 반환한다.
    // 전체 보관본이 있으면 만료 시각도 유지해 다음 요청에서 재시도한다.
    if (typeof window === 'undefined' && lensListMemoState() === 'stale' && allMemo.has('lens')) return [];
    return extendBeyondCap('lens', latest);
  });
}
export async function fetchAllVideos(): Promise<CmsVideo[]> {
  return memoAll('video', async () => extendBeyondCap('video', await fetchVideos()));
}

/** 목록 링크에만 필요한 필드. 본문·포맷별 문답과 원문 메타데이터는 상세에서 가져온다. */
export type LensCard = Pick<CmsLens, 'id' | 'headline' | 'context' | 'date' | 'published_at' |
  'category' | 'subcategory' | 'paper_section' | 'photo_image_url' | 'cover_image_url'>;

export interface CmsCategoryPage {
  items: LensCard[];
  featured: LensCard[];
  rail: LensCard[];
  subcategories: string[];
  total: number;
  page: number;
}

/** 공개 분류용 CMS 경로는 쿼리를 전달한다. 임의 기간은 서버의 공유 캐시에 쌓지 않는다. */
export async function fetchCategoryCards(slug: string, page: number, size: number, sub: string,
  period: { from: string; to: string } | null): Promise<CmsCategoryPage> {
  const params = new URLSearchParams({ slug, page: String(page), size: String(size) });
  if (sub !== 'all') params.set('sub', sub);
  if (period) {
    params.set('start', period.from);
    params.set('end', period.to);
  }
  const url = `${CMS_API_URL}/api/v2/posts/cards/category?${params}`;
  return cached(url, async () => {
    const res = await fetch(url, period ? { cache: 'no-store' } : cacheOpts('posts:lens'));
    if (!res.ok) throw new Error(`CMS category HTTP ${res.status}`);
    const data = await res.json() as CmsCategoryPage;
    if (!Array.isArray(data?.items) || !Array.isArray(data.featured) || !Array.isArray(data.rail)
      || !Array.isArray(data.subcategories) || !Number.isSafeInteger(data.total) || data.total < 0
      || data.page !== Math.min(page, Math.max(1, Math.ceil(data.total / size)))
      || data.items.length !== Math.min(size, Math.max(0, data.total - (data.page - 1) * size))) {
      throw new Error('Invalid CMS category page');
    }
    return plainMarks(data);
  });
}

export async function fetchLensCards(): Promise<LensCard[]> {
  return cached('lens:cards', async () => {
    try {
      const res = await fetch(`${CMS_API_URL}/api/v2/posts/cards/latest`, cacheOpts('posts:lens'));
      if (res.ok) {
        const data = await res.json() as { cards?: LensCard[] };
        if (Array.isArray(data.cards) && data.cards.length) return plainMarks(data.cards);
      }
    } catch {
      // CMS가 교체되거나 응답이 깨져도 기존 목록으로 링크를 그린다.
    }
    return fetchLensPosts();
  });
}

/** 상세와 메타데이터 전용. 404만 없는 글로 보고 일시 장애는 ISR에 빈 페이지로 남기지 않는다. */
export async function loadArticle(slug: string): Promise<CmsLens | null> {
  const url = `${CMS_API_URL}/api/v2/posts/${encodeURIComponent(slug)}?channel=lens`;
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, cacheOpts('posts:lens'));
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`CMS article HTTP ${res.status}`);
      const data = (await res.json()) as { post?: CmsLens };
      if (!data.post?.id) throw new Error('Missing article');
      return plainTitles(data.post);
    } catch (error) {
      if (attempt >= 1) throw error;
      await new Promise(resolve => setTimeout(resolve, 120));
    }
  }
}

export async function fetchLensBySlug(slug: string): Promise<CmsLens | null> {
  return loadArticle(slug).catch(() => null);
}

// 지면 본문 채우기(2026-12-21) — 목록 API의 레터 핵심 문장(bullets)은 기사당 1문장뿐이라 홈 지면 톱기사가 비어 보인다.
// 지면에 실제로 나오는 기사(지면 면이 있는 글, 최대 16건)만 단건 조회해 레터 본문 문단을 앞에서부터 900자까지 bullets 자리에 넣는다.
// 소제목 줄(◾·■로 시작)은 뺀다. 단건 조회가 실패하면 원래 bullets를 그대로 둔다. 응답은 cacheOpts로 캐시된다.
// 나중에 백엔드 목록 축약판(cms_posts_shaping.shape_lens_summary)이 본문 앞부분을 주게 되면 이 함수는 지운다.
const LETTER_LEAD_MAX_POSTS = 16;
/** brief를 켜면 홈 대표 기사용 요약과 원 기자 이름도 붙인다(지난 지면은 쓰지 않아 뺀다). */
export async function withLetterLead(posts: CmsLens[], { brief = false } = {}): Promise<CmsLens[]> {
  const targets = new Set(posts.filter((l) => l.paper_section).slice(0, LETTER_LEAD_MAX_POSTS).map((l) => l.id));
  const details = await Promise.all(posts.map((l) => (targets.has(l.id) ? fetchLensBySlug(l.id) : Promise.resolve(null))));
  return posts.map((post, i) => {
    // 만들지 못한 웹툰·영상은 형식 아이콘이 뜨지 않게 뺀다.
    const ready = details[i]?.lenses && new Set(details[i].lenses.filter(lensHasMedia).map((f) => f.label));
    const l = ready ? {
      ...post,
      ...(brief && { brief: homeBrief(details[i]!), reporter_name: details[i]!.reporter_name }),
      lenses: (post.lenses ?? []).filter((f) => ready.has(f.label)),
    } : post;
    const letter = (details[i]?.lenses ?? []).find((f) => f.format === 'letter' || f.label === '레터');
    const paras = (letter?.paragraphs ?? [])
      .map((t) => stripMarks(t.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()))
      .filter((t) => t && !/^[◾■▶●◆]/.test(t));
    if (paras.length === 0) return l;
    // 상세 응답에서 검증된 도입 도해 한 개만 지면에 전달한다.
    const intro = Array.isArray(letter?.panels)
      ? letter.panels.find(p => p?.slot === 'intro' && validPanel(p, letter.paragraphs ?? [])) : undefined;
    return {
      ...l,
      lenses: (l.lenses ?? []).map((f) => (f.format === 'letter' || f.label === '레터' ? { ...f, bullets: trimBullets(paras), panels: intro ? [intro] : undefined } : f)),
    };
  });
}

export type { CmsChannel, CmsLetter, CmsTrendCard, CmsWebtoon, CmsVideo, CmsLensItem, CmsLens } from "./cmsPostTypes";

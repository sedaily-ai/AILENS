import path from "node:path";
import type { NextConfig } from "next";
import { SITE_URL } from "./src/shared/constants/site";

const nextConfig: NextConfig = {
  // SSR 모드: admin 발행이 재빌드 없이 즉시 반영되려면 매 요청마다 서버가 렌더링해야 한다.
  output: "standalone",
  outputFileTracingIncludes: { "/mylens": ["./src/widgets/LivingDashboard/dashboard.html"] },
  // 열린 탭이 이전 빌드의 RSC와 새 화면을 섞지 않게 한다.
  deploymentId: process.env.DEPLOYMENT_VERSION,
  // 응답 헤더 X-Powered-By: Next.js를 내보내지 않는다(보안 점검 2026-11: 프레임워크 노출 제거).
  poweredByHeader: false,
  // 로컬 개발 화면 왼쪽 아래의 "Compiling…/Rendering…" 표시를 끈다. 코드 오류 창은 그대로 뜬다(배포본에는 원래 없음).
  devIndicators: false,
  // 트레이싱 루트를 이 앱 폴더로 고정한다. 제거하면 배포가 깨진다.
  // 2026-10-13 모노레포 전환 — 레포 루트로 올렸다. service/frontend 가 @ailens/domain
  // (레포 루트 packages/) 에 의존하므로, 트레이싱 루트를 앱 폴더로 좁히면 standalone 이
  // 그 공유 패키지를 산출물에 담지 못해 런타임에 모듈이 누락된다. 루트로 잡으면 산출물이
  // `.next/standalone/service/frontend/server.js` 구조가 되므로, Dockerfile·deploy.sh 의
  // COPY/검증 경로가 이 중첩을 전제해야 한다(둘 다 그에 맞춰 수정됨).
  outputFileTracingRoot: path.join(__dirname, '../..'),
  // 로컬 dev 전용. 레포 경로에 한글이 섞여 있으면(회사/서울경제신문/...) Turbopack이 루트를 상위로 추론할 때
  // "start byte index N is not a char boundary" TurbopackInternalError로 죽는다.
  // root를 이 앱 폴더로 고정하면 식별자가 ASCII(src/...) 상대경로로만 남아 패닉을 피한다(admin/frontend와 동일 조치).
  // (webpack 빌드용 outputFileTracingRoot 와 독립 — 이쪽은 dev 서버 전용이라 앱 폴더 유지)
  turbopack: { root: path.join(__dirname) },
  // ISR 페이지의 Cache-Control `stale-while-revalidate` 길이. 기본값은 약 1년이라, 방문자가 적은 사이트에서는
  // CloudFront가 만료된 낡은 HTML을 먼저 보여 주고 뒤에서 갱신하는 경로를 자주 타 첫 방문자가 오래된 화면을 본다.
  // 600초면 s-maxage(홈 300초) + 낡은 채로 허용 300초 = 최대 10분 안에는 새 HTML을 받는다. 원본 재생성 주기·SEO에는 영향이 없다.
  expireTime: 600,
  experimental: {
    optimizePackageImports: ["lucide-react"],
    // [slug] page.tsx들은 generateStaticParams로 <Link> 프리페치가 켜져 있으나, staleTimes를 정하지 않으면 Next 기본값이
    // 보수적이라 프리페치한 데이터가 있어도 클릭 시 재요청한다. 이 값은 브라우저 세션 내 클라이언트 캐시 유지 시간이며,
    // admin 발행 즉시 반영은 서버 fetch revalidate(60~300초)와 CloudFront 60초 캐시가 별도로 담당한다.
    staleTimes: { dynamic: 30, static: 180 },
  },
  // 이미지 최적화. Docker(linux/arm64)에서 빌드해 Fargate로 배포하므로 sharp가 맞는 바이너리로 설치된다.
  // 이미지 서버(서울경제 wimg, 우리 S3 미디어 버킷, 유튜브 썸네일)가 크기 변환을 지원하지 않아 작은 썸네일 칸에도
  // 원본을 받게 되므로, Next 내장 최적화(/_next/image: 필요한 폭으로 줄이고 WebP 변환)를 쓴다.
  // 허용 호스트 밖 이미지는 변환이 거부되므로 새 이미지 호스트를 쓰는 컴포넌트가 생기면 여기에 추가한다.
  // 커스텀 loader를 쓰면 내장 /_next/image 엔드포인트가 꺼져 404가 되므로 기본 로더를 쓴다.
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: new URL(SITE_URL).hostname, pathname: '/timemachine-newspaper/img/**' },
      { protocol: 'https', hostname: new URL(SITE_URL).hostname, pathname: '/timemachine-newspaper/cards/**' },
      { protocol: 'https', hostname: 'wimg.sedaily.com' },
      { protocol: 'https', hostname: 'sedaily-mbti-cms-media-dev.s3.us-east-1.amazonaws.com' },
      { protocol: 'https', hostname: 'img.youtube.com' },
    ],
    formats: ['image/webp'],
    qualities: [75, 85], // 75 = 기본, 85 = 웹툰 컷(글자가 많아 조금 더 높게)
    deviceSizes: [360, 480, 640, 768, 1024, 1280, 1600],
    imageSizes: [40, 72, 96, 132, 160, 200, 256, 320],
    // 변환 결과를 30일 캐시 — CloudFront가 /_next/image를 같은 키로 캐시하면 서버는 같은 변환을 반복하지 않는다.
    // 기사 사진은 발행 뒤 바뀌지 않는다. 하루로 두면 매일 다시 변환해, 처음 보는 사진이 첫 바이트 p50 0.72초·p90 2.67초
    // (2026-10-28 실측, 다시 보면 0.06초) 걸리는 일이 하루 지난 기사마다 반복된다.
    minimumCacheTTL: 2592000,
  },
  // 사주는 별도 서비스(saju.sedaily.ai)다. 옛 /fortune·/saju-match 링크·북마크는 그쪽으로 보낸다.
  // 봇·AI 크롤러가 자주 가져가는 파일의 CDN 캐시를 명시한다(2026-10-09). 기본값(max-age=0 must-revalidate)이면 CloudFront가 캐시하지 않고 압축도 하지 않아
  // 요청마다 오리진까지 간다. 사이트맵은 달 단위 파일이라 s-maxage를 길게 둬도 발행 반영(최대 1시간)이 충분하다.
  async headers() {
    const swr = (sMaxAge: number, stale: number) => `public, s-maxage=${sMaxAge}, stale-while-revalidate=${stale}`;
    return [
      { source: "/sitemap/:path*", headers: [{ key: "Cache-Control", value: swr(3600, 86400) }] },
      { source: "/news-sitemap.xml", headers: [{ key: "Cache-Control", value: swr(300, 1800) }] },
      { source: "/rss.xml", headers: [{ key: "Cache-Control", value: swr(600, 1800) }] },
      { source: "/:slug/rss.xml", headers: [{ key: "Cache-Control", value: swr(600, 1800) }] },
      { source: "/robots.txt", headers: [{ key: "Cache-Control", value: "public, max-age=300, s-maxage=3600" }] },
      { source: "/llms.txt", headers: [{ key: "Cache-Control", value: "public, max-age=300, s-maxage=3600" }] },
      { source: "/fonts/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, s-maxage=604800" }] },
      { source: "/:file(favicon-32.png|icon-192.png|icon-512.png|apple-touch-icon.png|og-image.png|icon.svg|lens.png)", headers: [{ key: "Cache-Control", value: "public, max-age=86400, s-maxage=86400" }] },
      // 본지 "MBTI로 읽기" 위젯 스크립트(public/widget) — 본지 기사 페이지마다 불리므로 CDN이 하루 보관하고 본지에서 불러 쓸 수 있게 CORS를 연다.
      // 스크립트를 바꾸면 배포 뒤 /widget/* 캐시를 무효화한다.
      {
        source: "/widget/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400" },
          { key: "Access-Control-Allow-Origin", value: "*" },
        ],
      },
      // sedaily.ai 가 iframe 으로 넣는 위젯 페이지 — 이 경로만 프레임 삽입을 허용한다(나머지는 CloudFront 의 X-Frame-Options: SAMEORIGIN 유지).
      // 위젯 페이지는 문안·모드가 바뀌면 바로 반영돼야 하므로 /widget/* 의 1시간 보관(위)보다 짧게 둔다.
      {
        source: "/widget/frame.html",
        headers: [
          { key: "Cache-Control", value: "public, max-age=0, s-maxage=300, must-revalidate" },
          { key: "Content-Security-Policy", value: `frame-ancestors 'self' https://sedaily.ai https://www.sedaily.ai${process.env.NODE_ENV === "production" ? "" : " http://localhost:*"}` },
        ],
      },
      // sedaily.ai 의 "AI LENS 미리보기" iframe 이 띄우는 홈(/embed/home → 홈으로 rewrite). 이 경로만 프레임 삽입을 허용하고 검색에는 노출하지 않는다.
      {
        source: "/embed/home",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Content-Security-Policy", value: `frame-ancestors 'self' https://sedaily.ai https://www.sedaily.ai${process.env.NODE_ENV === "production" ? "" : " http://localhost:*"}` },
        ],
      },
    ];
  },

  // /sitemap.xml 은 사이트맵 색인이다. 파일 라우트(app/sitemap.xml/route.ts)로 두면 개발 서버에서 sitemap.ts(generateSitemaps)의 메타데이터 라우트와
  // "Conflicting route and metadata at /sitemap.xml" 로 충돌해 앱 전체가 500이 되므로, 색인은 /sitemap-index 에 두고 여기서 /sitemap.xml 로 다시 쓴다.
  async rewrites() {
    const devNewspaperData = process.env.NODE_ENV === "development"
      ? [{ source: "/timemachine-newspaper/:path*", destination: "https://ailens.sedaily.ai/timemachine-newspaper/:path*" }]
      : [];
    return {
      beforeFiles: [
        ...devNewspaperData,
        { source: "/sitemap.xml", destination: "/sitemap-index" },
        // 홈을 iframe 미리보기용 주소로도 내보낸다. 주소가 따로 있어야 CloudFront 가 이 경로에만 프레임 허용 헤더를 붙일 수 있다.
        { source: "/embed/home", destination: "/" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },

  async redirects() {
    // /lens?page=N, /webtoon?page=N 옛 링크 정리는 has+쿼리 대신 src/middleware.ts에서 한다
    // (redirects()+has 조합은 destination에 캡처값을 써도 원본 쿼리스트링을 지우지 못해 "/lens/page/2?page=2" 같은 URL이 된다).
    const rules: Array<{ source: string; destination: string; permanent: boolean }> = [
      { source: "/fortune", destination: "https://saju.sedaily.ai", permanent: true },
      { source: "/fortune/:path*", destination: "https://saju.sedaily.ai", permanent: true },
      { source: "/saju-match", destination: "https://saju.sedaily.ai", permanent: true },
      { source: "/saju-match/:path*", destination: "https://saju.sedaily.ai", permanent: true },
      // 폐기된 아카이브(/trend)는 /lens로 보낸다.
      // 증시와 시그널을 합친 분류 개편(2026-10-09): 옛 /signal 은 /markets 로 영구 이동한다. 기사 주소(/signal/연/월/일/슬러그)도 /markets 아래로 보내면
      // 기사 상세가 글의 실제 분류 주소로 한 번 더 정본 이동시킨다.
      { source: "/signal", destination: "/markets", permanent: true },
      { source: "/signal/page/1", destination: "/markets", permanent: true },
      { source: "/signal/page/:n", destination: "/markets/page/:n", permanent: true },
      { source: "/signal/rss.xml", destination: "/markets/rss.xml", permanent: true },
      { source: "/signal/:year(\\d{4})/:month/:day/:slug", destination: "/markets/:year/:month/:day/:slug", permanent: true },
      { source: "/trend", destination: "/lens", permanent: true },
      { source: "/trend/:path*", destination: "/lens", permanent: true },
      // /letters, /column, /issue-talk 아카이브 목록은 폐기되어 /lens로 보낸다.
      // /letters/{id}·/letters/view 상세 라우트는 유지하므로 /letters/:path*는 만들지 않는다.
      { source: "/letters", destination: "/lens", permanent: true },
      { source: "/column", destination: "/lens", permanent: true },
      { source: "/issue-talk", destination: "/lens", permanent: true },
      // 폐기된 "재테크"(/investing) 카테고리. sitemap으로 색인됐을 수 있어 404 대신 리다이렉트한다.
      { source: "/investing", destination: "/lens", permanent: true },
      // /archive도 색인됐을 수 있어 404 대신 영구 리다이렉트한다.
      { source: "/archive", destination: "/lens", permanent: true },
      // 웹툰·영상·오디오 목록 페이지는 같은 기사의 형식 탭과 중복이라 폐기하고 /lens로 모은다.
      // 개별 상세(/webtoon/{slug}, /video/{slug}, /listen/{slug})는 해당 기사 페이지로 영구 이동하도록 각 page.tsx가 처리한다(기사 없는 글만 렌더).
      // 시리즈 회차 목록(/webtoon/series/{slug})은 쓰지 않아 페이지를 없애고 /lens로 모은다(2026-10-09).
      { source: "/webtoon/series/:path*", destination: "/lens", permanent: true },
      { source: "/webtoon", destination: "/lens", permanent: true },
      { source: "/webtoon/all", destination: "/lens", permanent: true },
      { source: "/webtoon/page/:n", destination: "/lens", permanent: true },
      { source: "/video", destination: "/lens", permanent: true },
      { source: "/video/page/:n", destination: "/lens", permanent: true },
      { source: "/listen", destination: "/lens", permanent: true },
      { source: "/listen/page/:n", destination: "/lens", permanent: true },
      // /lens/:slug → /:slug 리다이렉트는 두지 않는다. 카테고리를 알아야 정본 주소로 한 번에(308) 보낼 수 있어
      // 설정 파일이 아니라 app/(content)/lens/[slug]/page.tsx 라우트에서 처리한다. /lens·/lens/page/:n은 그대로 유지한다.
    ];
    return rules;
  },
};

export default nextConfig;

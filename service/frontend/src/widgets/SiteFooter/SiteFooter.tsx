// 전역 푸터. SEO/E-E-A-T 신호 + 발행처 + 소셜.
// 모든 페이지 하단에 마운트(app/layout.tsx)되며 클라이언트 인터랙션이 없어 서버 컴포넌트다.
import { ECON_CATEGORIES } from '@ailens/domain';
// JSON-LD(구조화 데이터)에만 있던 발행처 관계·사업자정보를 화면에 보이는 텍스트로도 노출해야 E-E-A-T 신호가 실제로 작동한다.

// 아이콘은 모두 같은 톤(currentColor 라인아트, rounded-square 컨테이너)으로 통일하며 브랜드 원색은 쓰지 않는다.
// 서울경제신문 공식 채널과 RSS는 JSON-LD sameAs와 별개로 실제 보이는 링크로도 노출한다(E-E-A-T).
const SOCIAL: { label: string; href: string; icon: React.ReactElement }[] = [
  {
    // AI LENS 자체 계정. 이 푸터는 AI LENS 제품 페이지용이라 방문자와 가장 관련 있는 계정 하나만 보여준다(sameAs에는 서울경제 부계정도 남아 있다).
    label: 'Instagram',
    href: 'https://www.instagram.com/lens.sedaily/',
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    label: 'YouTube',
    href: 'https://www.youtube.com/@서울경제신문',
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="2.5" y="6" width="19" height="12" rx="3" />
        <path d="M10.5 9.5v5l4-2.5-4-2.5z" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    label: '네이버TV',
    href: 'https://tv.naver.com/sed.thumb',
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <text x="12" y="15.8" textAnchor="middle" fontSize="10.5" fontWeight={800} fill="currentColor" stroke="none">N</text>
      </svg>
    ),
  },
  {
    label: 'Facebook',
    href: 'https://www.facebook.com/seouleconomydaily/',
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <circle cx="12" cy="12" r="9" />
        <text x="12" y="16" textAnchor="middle" fontSize="11" fontWeight={800} fontFamily="Georgia, serif" fill="currentColor" stroke="none">f</text>
      </svg>
    ),
  },
  {
    label: 'X',
    href: 'https://x.com/sedaily_com',
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <path d="M8 8l8 8M16 8l-8 8" />
      </svg>
    ),
  },
  {
    label: '네이버플레이스',
    href: 'https://map.naver.com/p/search/서울경제신문/place/38281793',
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 21s7-7.4 7-12a7 7 0 0 0-14 0c0 4.6 7 12 7 12z" />
        <circle cx="12" cy="9" r="2.3" />
      </svg>
    ),
  },
  {
    label: 'RSS',
    href: '/rss.xml',
    icon: (
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="7.2" cy="16.8" r="1.3" fill="currentColor" stroke="none" />
        <path d="M6.7 11.7a6.1 6.1 0 0 1 5.6 5.6" />
        <path d="M6.7 7.2a10.6 10.6 0 0 1 10.1 10.1" />
      </svg>
    ),
  },
];

// '서비스 소개'(/onboarding)는 헤더 상시 노출 대신 푸터에 둔다. '회사소개'(/about, 발행처·E-E-A-T 공시)와는 다른 페이지다.
// 서비스가 무엇인지는 /onboarding, 누가 어떻게 운영하는지는 /about이다.
const NAV: { label: string; href: string }[] = [
  { label: '서비스 소개', href: '/onboarding' },
  { label: '회사소개', href: '/about' },
  { label: '문의', href: '/contact' },
  { label: '이용약관', href: '/terms' },
  { label: '개인정보처리방침', href: '/privacy' },
];

// 콘텐츠 허브 링크. 모든 페이지 하단에 카테고리 페이지 링크를 두어 크롤러가 어느 글에서 시작하든 몇 클릭 안에 전체 구조를 발견하게 한다
// (사이트맵과 별개로 실제 보이는 링크가 있어야 내부 링크 가중치에 유리하다).
// headerTabs.ts/FeedPage.tsx와 별도로 관리되는 사본이므로, 상단 탭 개편이 누락되지 않도록 ECON_CATEGORIES에서 직접 생성한다.
const CONTENT_LINKS: { label: string; href: string }[] = [
  ...ECON_CATEGORIES.map((c) => ({ label: c.label, href: `/${c.slug}` })),
  { label: '전체 콘텐츠', href: '/lens' },
  { label: '레터', href: '/letter' },
  { label: '단어장', href: '/words' },
];

// 2026-12-16 지면 톤으로 개편 — 헤더(.hdr-paper)와 같은 종이색·먹색 두 줄 괘선을 위아래 대칭으로 쓰고, 신문 판권란처럼 발행 정보를 정리한다.
const INK = '#2b2823';
const RULE = '#c9c6bd';
const SOFT = '#6b665c';
const FAINT = '#8f897d';

export function SiteFooter({ reservePlayerSpace = false }: { reservePlayerSpace?: boolean }) {
  const year = new Date().getFullYear();
  return (
    <footer
      className="sf"
      style={{
        // 하단 패딩에 TodayNewsPlayer.tsx의 고정 높이(63px)를 더한다 — 플레이어는 메인 피드('/')에서만 뜨므로 ConditionalFooter가 그때만 넘긴다.
        ['--footer-player-space' as string]: reservePlayerSpace ? '64px' : '0px',
      }}
    >
      <style>{`
        .sf { position: relative; margin-top: 0; background: #f3f2ee; color: ${INK}; border-top: 1px solid ${INK}; box-shadow: inset 0 2px 0 #f3f2ee; padding: 0 clamp(20px, 4vw, 44px) calc(clamp(24px, 3vw, 32px) + var(--footer-player-space)); }
        .sf::before { content: ''; position: absolute; left: 0; right: 0; top: -4px; border-top: 1px solid ${RULE}; }
        .sf a { color: inherit; text-decoration: none; }
        .sf-in { max-width: 1232px; margin: 0 auto; }
        .sf-mast { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px 24px; flex-wrap: wrap; padding: 26px 0 14px; border-bottom: 1px solid ${INK}; }
        .sf-name { margin: 0; font-weight: 900; font-size: 34px; line-height: 1; letter-spacing: -.02em; }
        .sf-tag { margin: 8px 0 0; font-family: 'Noto Serif KR', serif; font-size: 13px; color: ${SOFT}; }
        .sf-soc { display: flex; flex-wrap: wrap; gap: 6px; }
        .sf-soc a { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; border: 1px solid ${RULE}; border-radius: 2px; color: ${SOFT}; transition: color .15s ease, border-color .15s ease, background .15s ease; }
        .sf-soc a:hover { color: ${INK}; border-color: ${INK}; background: #ebe9e3; }
        .sf-cols { display: grid; grid-template-columns: 2fr 1fr 1fr; border-bottom: 1px solid ${RULE}; }
        .sf-col { padding: 16px 20px 18px; }
        .sf-col:first-child { padding-left: 0; }
        .sf-col + .sf-col { border-left: 1px solid ${RULE}; }
        .sf-k { margin: 0 0 10px; font-size: 11px; font-weight: 800; letter-spacing: .14em; color: ${FAINT}; }
        .sf-links { display: flex; flex-wrap: wrap; gap: 6px 0; margin: 0; padding: 0; list-style: none; }
        .sf-links li { font-size: 13.5px; font-weight: 600; }
        .sf-links li + li::before { content: ''; display: inline-block; width: 1px; height: 10px; margin: 0 11px; background: ${RULE}; vertical-align: 0; }
        .sf-col:first-child .sf-links { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 16px; max-width: 460px; }
        .sf-col:first-child .sf-links li { font-size: 14px; }
        .sf-col:first-child .sf-links li + li::before { display: none; }
        .sf-col-v .sf-links { flex-direction: column; }
        .sf-col-v .sf-links li { font-size: 13px; font-weight: 500; color: ${SOFT}; }
        .sf-col-v .sf-links li + li::before { display: none; }
        .sf-links a:hover { color: ${INK}; text-decoration: underline; text-underline-offset: 3px; }
        .sf-imp { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 24px; padding-top: 14px; font-size: 11.5px; line-height: 1.75; color: ${FAINT}; }
        .sf-imp p { margin: 0; }
        .sf-imp b { font-weight: 700; color: ${SOFT}; }
        .sf-imp a { text-decoration: underline; text-underline-offset: 2px; }
        .sf-copy { align-self: end; text-align: right; font-family: 'Noto Serif KR', serif; color: ${SOFT}; white-space: nowrap; }
        @media (max-width: 760px) {
          .sf-cols { grid-template-columns: 1fr 1fr; }
          .sf-col:first-child { grid-column: 1 / -1; padding-right: 0; border-bottom: 1px solid ${RULE}; }
          .sf-col:nth-child(2) { padding-left: 0; border-left: none; }
          .sf-imp { grid-template-columns: 1fr; }
          .sf-copy { text-align: left; }
        }
      `}</style>
      <div className="sf-in">
        {/* 제호 줄 — 지면 제호와 같은 굵은 LENS + 한 줄 소개, 오른쪽 공식 채널 */}
        <div className="sf-mast">
          <div>
            <p className="sf-name">LENS</p>
            <p className="sf-tag">서울경제신문이 만드는 오늘의 지면</p>
          </div>
          <div className="sf-soc">
            {SOCIAL.map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} title={s.label}>
                {s.icon}
              </a>
            ))}
          </div>
        </div>

        {/* 링크 3단 — 지면(카테고리, 크롤러용 허브 링크 겸함) · 더 보기 · 안내(정책) */}
        <div className="sf-cols">
          <nav className="sf-col" aria-label="지면">
            <p className="sf-k">지면</p>
            <ul className="sf-links">
              {CONTENT_LINKS.slice(0, -3).map((n) => (
                <li key={n.href}><a href={n.href}>{n.label}</a></li>
              ))}
            </ul>
          </nav>
          <nav className="sf-col sf-col-v" aria-label="더 보기">
            <p className="sf-k">더 보기</p>
            <ul className="sf-links">
              {CONTENT_LINKS.slice(-3).map((n) => (
                <li key={n.href}><a href={n.href}>{n.label}</a></li>
              ))}
            </ul>
          </nav>
          <nav className="sf-col sf-col-v" aria-label="안내">
            <p className="sf-k">안내</p>
            <ul className="sf-links">
              {NAV.map((n) => (
                <li key={n.href}><a href={n.href}>{n.label}</a></li>
              ))}
            </ul>
          </nav>
        </div>

        {/* 판권란 — 발행처·사업자 정보(E-E-A-T), 지원사업·AI 생성 고지 */}
        <div className="sf-imp">
          <div>
            <p>
              <b>발행</b> <a href="https://www.sedaily.com" target="_blank" rel="noopener noreferrer">서울경제신문</a> · 1960년 8월 1일 창간 · 대표 손동영 · 사업자등록번호 208-81-10310
            </p>
            <p>서울특별시 종로구 율곡로 6 트윈트리타워 B동 14~16층 · 대표전화 02-724-8600 · <a href="https://en.sedaily.com" target="_blank" rel="noopener noreferrer">English Edition</a></p>
            <p>AI LENS는 한국언론진흥재단 지원을 받아 개발한 인지양식 유형별 서비스입니다. 본 서비스는 AI가 생성한 콘텐츠를 제공합니다.</p>
          </div>
          <p className="sf-copy">© {year} 서울경제신문</p>
        </div>
      </div>
    </footer>
  );
}

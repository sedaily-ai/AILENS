# AI LENS 공개 웹 — 아키텍처 규칙

## 기술 스택
- Next.js 16.4.6 (App Router, src/app/)
- React 19.2.4 + TypeScript 5
- Tailwind CSS v4
- 상태 관리: React Context (AuthContext)
- 데이터 페칭: useEffect + fetch (라이브러리 미사용)
- 테스트는 Vitest로 실행한다.

## 명령어
- 작업 중에는 이 폴더에서 `bash scripts/check.sh src/수정파일.tsx`로 관련 파일을 확인한다.
- 전체 검사는 `bash scripts/check.sh`로 실행한다.
- 타입 체크: `npx tsc --noEmit`
- 빌드: `npm run build`
- 순수 함수 테스트: `npm run test:lens-blocks`(레터 본문 파서)
- 배포할 버전은 main Docker 빌드에서 검사한다. 작업 중 로컬 빌드의 기준은 루트 CLAUDE.md를 따른다.

## 아키텍처: Feature-Sliced Design (FSD)

### 실제 폴더 구조 (2026-10-06 재확인, MBTI 코너(`features/mbti`) 제거 — `find src -maxdepth 2 -type d` 결과
그대로다. 예전 버전은 `(main)/elderly`·`(main)/timemachine`·
`(main)/subscription`, `features/community`·`news-dna`·`elderly`·
`timemachine`·`subscription`·`story`·`admin`, `entities/article`·`post`
같은 존재하지 않는 폴더를 나열하고 있었다 — 전부 사주 앱 분리(2026-08-09)·
FSD 이행 과정에서 사라졌거나 애초에 계획만 있던 것들. 새 폴더가 생기면
이 블록을 다시 `find`로 재생성할 것, 손으로 추측해서 늘리지 말 것. 이
코드블록이 예전엔 닫는 fence 없이 "### 의존성 방향"·"### Feature 모듈
구조" 절까지 통째로 삼켜서 그 두 절이 마크다운 헤딩이 아니라 코드
텍스트로 렌더되고 있었다 — 아래에서 제대로 닫는다.)
```
src/
├── app/                         # Next.js App Router — 라우팅+메타데이터.
│   │                            # FSD의 app 레이어를 겸한다(별도 src/pages/
│   │                            # 라우팅 폴더는 없음 — 아래 "pages 레이어" 참조).
│   ├── (auth)/                  # 로그인/온보딩 시작/콜백
│   ├── (company)/               # 문의·약관·개인정보·style 등 정적 페이지
│   ├── (content)/               # lens/letters/webtoon/video/timeline 등 콘텐츠 라우트
│   ├── (economy)/               # 경제 카테고리 라우트
│   ├── api/                     # Route Handlers
│   ├── start/                   # 온보딩 6단계 위저드 진입 라우트(features/onboarding 참조)
│   └── layout.tsx / providers.tsx / sitemap.ts / rss.xml
├── widgets/                     # ArticlePageShell,
│   │                            # CategoryArchiveClient, FeedPage, Header,
│   │                            # HomeSideBar, SentenceSelectionPopover,
│   │                            # SiteFooter, StaticPageShell, TodayNewsPlayer, WordsPage
│   │                            # — 폴더명이 PascalCase다(예외, "파일 네이밍
│   │                            # 컨벤션" 참조 — features/entities는 kebab-case 그대로).
├── features/
│   ├── archive/                 # 내 서랍 (저장 문장)
│   ├── auth/                    # 로그인 폼
│   ├── news-feed/               # 뉴스 피드 탭
│   ├── onboarding/              # 온보딩 위저드(Moment/Glance 흐름)
│   ├── question/                # AI 질문 탭
│   └── timeline/                # 타임라인 뉴스
├── entities/
│   └── user/                    # AuthContext 등 사용자 도메인
└── shared/
    ├── ui/                      # 공통 UI (ArticleAudioPlayer, ArticleShareButtons 등)
    ├── hooks/                   # 공통 훅
    ├── lib/                     # API 클라이언트, mediaPlayerFormat 등
    ├── data/                    # games 등 공통 데이터
    ├── config/                  # API config, Cognito auth config
    ├── types/                   # 공통 타입
    ├── constants/                # SITE_URL 등 공통 상수
    └── utils/                   # analytics, 유틸 함수
```

### 의존성 방향 (단방향만 허용)
- app → pages → widgets → features → entities → shared
- 같은 레이어 간 import 금지 (features/auth → features/onboarding ❌)
- 하위에서 상위 import 금지 (shared → features ❌)

### Feature 모듈 구조
```
features/[feature-name]/
├── components/
├── hooks/
├── services/
├── types/
└── index.ts         # 공개 API — 외부 노출용만 export
```

### index.ts 규칙
- 외부에서는 index.ts 통해서만 import
- ✅ `import { NewsFeedTab } from '@/features/news-feed'`
- ❌ `import { ArticleCard } from '@/features/news-feed/components/ArticleCard'`

## 수정 범위 제한 (필수)

### 반드시 지킬 것
1. 요청받은 feature 폴더만 수정
2. 다른 feature 폴더 파일 절대 수정하지 않음
3. shared/ 수정 필요 시 먼저 설명하고 승인 받기
4. app/ 폴더는 page.tsx re-export만 수정 가능
5. PR에서 전체 타입 검사를 통과해야 한다.

### 절대 하지 말 것
- feature 간 직접 import
- shared/에 특정 feature 전용 코드 넣기
- index.ts 거치지 않는 deep import
- 기존 동작을 변경하는 리팩토링 (구조만 바꿀 것)

## 리팩토링 안전 규칙
- 변경 전후 동작을 비교할 테스트를 실행한다.
- 리팩토링 = 구조 변경만, 로직 변경 없음
- 한 번에 하나의 작업만 (파일 이동 OR 컴포넌트 분리, 둘 다 동시에 X)
- 빌드 및 서버 렌더링 변경은 로컬에서도 빌드 성공을 확인한다.
- 의심스러우면 멈추고 물어볼 것

## 코드 스타일
- 컴포넌트: PascalCase (LoginForm.tsx)
- 폴더: kebab-case (news-feed/) — widgets/는 예외, PascalCase (아래 "파일 네이밍 컨벤션" 참조)
- 훅: useXxx (useArticles.ts)
- 타입: PascalCase (ArticleData)
- 상수: UPPER_SNAKE_CASE
- any 사용 금지 → unknown + 타입 가드
- useEffect는 파생 상태 계산에 사용 금지

## 파일 네이밍 컨벤션

### 기본 규칙
- 컴포넌트 (.tsx): PascalCase — `LoginButton.tsx`, `ArticleCard.tsx`
- 훅 (.ts): camelCase + use 접두사 — `useArticles.ts`, `useAuth.ts`
- 유틸/서비스/lib (.ts): camelCase — `formatDate.ts`, `apiClient.ts`
- 타입 (.ts): camelCase — `article.ts`, `user.ts`
- 상수 (.ts): camelCase — `categories.ts`, `reporterNames.ts`
- 데이터 (.ts): camelCase — `mbtiGroups.ts`, `famousBirthdays.ts`
- 폴더: kebab-case — `news-feed/`, `news-dna/`, `time-machine/`
- kebab-case 파일 금지 (폴더만 kebab-case)
- **예외 — `widgets/`는 PascalCase 폴더** (`widgets/Header/`, `widgets/FeedPage/`,
  `widgets/HomeSideBar/` 등, 2026-09-04 확인 — 12개 전부 예외 없이 PascalCase).
  `features/`·`entities/`는 위 규칙대로 kebab-case를 그대로 지키고 있다(`features/
  news-feed/`, `entities/saju/` 등). widgets만 컴포넌트 이름과 폴더명을 맞추는
  쪽으로 일관되게 굳어졌다고 판단해 — 리팩토링 감사에서 발견했지만 기존
  import 12곳을 전부 rename하는 대신 문서를 실제 관례에 맞춰 고쳤다. 새
  widget을 추가할 때도 kebab-case가 아니라 PascalCase 폴더를 쓸 것.

### 네이밍 원칙
- 파일명만 보고 역할을 알 수 있어야 함
- 너무 일반적인 이름 금지 (api.ts ❌ → apiClient.ts ✅)
- 접미사로 역할 표시:
  - UI 컴포넌트: 접미사 없음 또는 역할 (`ArticleCard`, `LoginButton`)
  - 페이지 컴포넌트: ~Page (`FeedPage`, `OnboardingPage`)
  - 모달: ~Modal (`WritePostModal`, `CompareModal`)
  - 탭: ~Tab (`QuestionTab`, `CommunityTab`)
  - 훅: use~ (`useArticles`, `useAudioPlayer`)
  - 서비스: ~Service (`postService`, `authService`)
  - API: ~Api (`articleApi`, `timeMachineApi`)
  - 유틸: 동사 또는 설명적 이름 (`formatDate`, `convertByline`)
  - 타입: 도메인명 (`article.ts`, `user.ts`)

## FSD 이행 현황 (2026-08-23 기준 — 코드 리팩토링 감사 때 재확인·갱신)

### 완료된 이동
- @/data/mbtiGroups → shared/data/mbtiGroups (완료, 옛 경로 참조 0건)
- @/config/api → shared/config/api (완료)
- @/contexts/AuthContext → entities/user/contexts/AuthContext (완료)
- `src/components/`(옛 mbti/story/timeline/character, 2026-08-05 문서에
  "6000줄+"로 기록됐던 폴더) — **완전히 삭제됨**, 더는 존재하지 않음.
  `entities/saju`, `entities/user` 2개는 생겼지만 `entities/article`,
  `entities/post`는 여전히 없음.

### pages 레이어 — 여전히 0% 구현
- `src/pages/` 폴더 자체가 여전히 없음
- 대신 `src/app/` 라우트 폴더 밑에 있는 `*ViewClient.tsx`/`*ListClient.tsx`
  (예: `lens/[slug]/LensViewClient.tsx` 1666줄, `letters/[id]/LetterDetailClient.tsx`
  1520줄)와 `widgets/FeedPage/FeedPage.tsx`(506줄, `/` 라우트의 실제 진입점)가
  사실상 "페이지 조합" 역할을 비공식으로 담당 중 — 큰 구조 결정이 필요해서
  이번 라운드에서도 손대지 않음(별도 승인 필요한 항목으로 분류, 코드
  리팩토링 감사 결과 참조).

### widgets/ — 스캐폴딩 아님, 실사용 중
- `widgets/Header/`: 배럴(`index.ts`) 있음
- `widgets/NavProgress/`, `widgets/SiteFooter/`: 배럴 있음
  (`app/layout.tsx`, `app/providers.tsx`가 배럴 경유로 import)

### 남은 위반 (2026-08-23 기준)
- deep-import: 2026-08-05엔 18건이었으나 대부분 해소됨(`fortune`/`couple-match`
  등은 사주 기능이 2026-08-09 완전 독립 앱으로 분리되며 이 코드베이스에서
  사라짐). 이번 라운드에서 새로 발견된 2건(`features/timeline` 컴포넌트를
  `page.tsx`/`TimelineDayClient.tsx`가 직접 import)도 배럴 경유로 수정 완료.
- `features/dna → features/news-feed` lateral import — `features/dna` 자체가
  없어져서 더는 해당 없음.
- `shared → widgets`/`shared → entities` 역방향 의존성 2건(해소됨):
  - `shared/ui/CategoryArchiveClient.tsx`가 `widgets/Header`를 import —
    페이지 조합 로직이 `shared/ui`에 잘못 놓인 것. `economyCategoryPage.tsx`
    (같은 성격, 서버 데이터 페칭+메타데이터+렌더 조합)와 함께
    `widgets/CategoryArchiveClient/`로 이전(2026-08-24, 배럴 신설·소비자
    8곳 import 경로 수정, `EconomyCategoryPage`로 개명).
  - `shared/ui/SajuMiniRail.tsx`가 `entities/saju`(도메인 계산 로직)를
    import — 도메인 결합된 위젯이 shared에 있던 것. 유일한 소비자였던
    `shared/ui/HomeSideBar.tsx`(HotLettersRail+SajuMiniRail 조합, 이것도
    같은 성격)와 함께 `widgets/HomeSideBar/`로 이전(2026-08-24, 배럴 신설·
    소비자 6곳 import 경로 수정). `HotLettersRail.tsx`는 엔티티 결합이
    없어 `shared/ui`에 그대로 둠(HomeSideBar가 절대경로로 import). 이
    이전이 `features/news-feed/NewsFeedTab.tsx → widgets/HomeSideBar` 라는
    새 위반(features는 widgets를 import 못 함)을 만들어서, `NewsFeedTab`이
    `HomeSideBar`를 직접 import하는 대신 렌더된 엘리먼트를 `sidebar`
    prop으로 받도록 바꾸고 조립은 `widgets/FeedPage/FeedPage.tsx`가
    하게 했다(의존성 역전) — `initialHotLetters` prop도 이제 FeedPage가
    직접 다루므로 NewsFeedTab에서 제거.

### 2026-08-05 정리 라운드 1 + 2026-08-23 정리 라운드 2 완료 내역
- (2026-08-05) `FeedPage.tsx` 죽은 코드 제거 1차: 도달 불가능한 팟캐스트
  플레이어·페이월 블록(~550줄) 삭제. 2171줄 → 1623줄.
- (2026-08-05) `features/dna/index.ts`, `widgets/NavProgress/index.ts`,
  `widgets/SiteFooter/index.ts` 배럴 신설.
- (2026-08-23) `FeedPage.tsx` 죽은 코드 제거 2차: 미사용 import·완전히
  죽은 state/핸들러(텍스트 선택 기능 전체 등) 삭제. 571줄 → 506줄
  (2026-08-05 이후 다른 세션에서 이미 1623→571로 더 줄어 있었음).
- (2026-08-23) `SITE_URL`(21개 파일 재정의) → `shared/constants/site.ts`
  중앙화, API Gateway URL 재하드코딩 3건 → `apiClient.ts` 경유로 통일,
  `features/timeline` deep-import 2건 수정, `set-state-in-effect` 안티패턴
  6곳 정리, `AuthContext.tsx`의 `any` 7곳 → `unknown`+타입가드 교체.

### `LensViewClient.tsx` 1666→657줄 — `lens/[slug]/components/`로 전면 분해
- (2026-08-24, 1차) `AutoPlayVideo`/`TrackedAudio`/`WebtoonCutGallery` 3개
  컴포넌트가 `LensViewClient.tsx` 안에 갇혀있어서 `VideoViewClient.tsx`가
  영상 재생을 직접 재구현해야 했던 문제(코드 리팩토링 감사에서 발견) —
  `shared/ui/`로 추출(다른 페이지도 재사용할 여지가 있어 `letters/`
  컴포넌트들과 달리 co-locate 대신 shared 선택). `VideoViewClient.tsx`는
  이번엔 그대로 둠 — `AutoPlayVideo`의 `active` prop이 탭 전환 시 자동
  재생/정지를 위한 것이라, 탭 개념이 없는 단일 영상 페이지에 `active=true`로
  고정하면 페이지 로드 즉시 `play()` 시도가 붙어 지금과 다른 동작이 될
  위험이 있어 "동작 변경 없음" 원칙상 보류.
- (2026-08-24, 2차 — "폴더>폴더 계층형으로 과감하게 쪼개기" 요청) 남은
  1612줄을 `lens/[slug]/components/`로 전면 분해:
  - `lensSamples.ts` — 데모 각본 하드코딩(`ARTICLE_FORMAT_SAMPLES`)과
    `mockDuration`/`articleFormatSample`/`coreSummaryBullets`/
    `articleBridgeSample` 순수 함수.
  - `CardnewsCarousel.tsx` — 인스타 카드뉴스 스타일 캐러셀(자기 `useState`
    보유, 독립 컴포넌트).
  - `FormatPicker.tsx` — 4개 포맷 타일 선택기(`lenses.map()`의 첫 번째
    루프, ~75줄).
  - `LensFormatPanel.tsx`(576줄) — 가장 큰 조각. `lenses.map()`의 두 번째
    루프(레터/웹툰/팟캐스트/영상 4갈래 렌더 분기 전체, 원래 530줄)를
    통째로 컴포넌트화 — 계산 로직(`scriptBullets`/`letterParagraphs`/
    `realWebtoonCuts` 등)까지 그대로 이동, 로직 변경 없음.
  `LensViewClient.tsx`엔 이제 state(active/lens/showSearch)·데이터
  로딩·헤더·`<FormatPicker/>`+`{lenses.map(...→<LensFormatPanel/>)}`
  배치만 남음.
  검증: tsc/eslint(불필요해진 import 다수 정리, `Calendar` 아이콘을
  헤더 부분에서 아직 쓰는 걸 tsc 에러로 잡아 즉시 복구)/build 통과.
  로컬 프로덕션 빌드 SSR 출력에서 `role="tabpanel"` 4개·`role="tab"`
  4개 전부 확인(SEO 요구사항 — 4개 포맷을 항상 DOM에 렌더하고 hidden
  으로만 감추는 것이 이 페이지의 핵심 전제라 개수까지 세어 재확인),
  200. Chrome 확장 미연결로 실제 탭 전환·영상 자동재생 등 인터랙션까지의
  브라우저 확인은 못함 — 필요시 재확인 요망.

### `LetterDetailClient.tsx` 1521→214줄 — `letters/[id]/components/`로 전면 분해
- (2026-08-24, 1차) 순수 HTML 가공 유틸(`decodeHtmlEntities`/`injectImageCaptions`/
  `splitBodyHtml`/`cleanSubtitle`/`letterCategoryLabel`, `BodyHtmlPart` 타입),
  용어 툴팁(`TermTooltip`+`wrapWithTerms`), 이전/다음 레터 내비게이션
  (`PrevNextLetterNav`+`PrevNextCard`, `NeighborLetter` 타입), 수치
  인포그래픽(`LetterChartBlock`)을 먼저 분리 — 처음엔 `letters/[id]/` 바로
  아래 형제 파일이었다가, "폴더>폴더 계층형으로" 요청에 따라 즉시
  `letters/[id]/components/`로 재배치 + 배럴(`index.ts`) 신설.
- (2026-08-24, 2차) 남아있던 5개 — `LetterBody`/`SentenceSelectionPopover`/
  `LetterSubscribeSection`/`LetterTextExtras`/`LetterBlock` — 도 전부 같은
  `components/`로 분리. 실제로는 서로 상태를 공유하지 않고 props로만
  엮여있어서(1차 때 우려했던 것보다 결합이 약함) 전부 뗄 수 있었다 —
  `LetterDetailClient.tsx`엔 이제 데이터 로딩/헤더/사이드바 배치만 남고
  실제 렌더는 `<LetterBody letter={...} nextLetter={...} prevLetter={...} />`
  한 줄로 위임. 다른 페이지가 쓸 일 없는 레터 상세 전용 조각들이라
  `shared/`가 아니라 co-locate 유지.
  검증: tsc/eslint(미사용 import 다수 정리 포함, 특히 `trackEvent` 삭제
  했다가 실제로 본체에서 아직 쓰고 있는 걸 lint로 잡아 즉시 복구)/build
  통과. 로컬 프로덕션 빌드로 실제 레터 상세 페이지 SSR 출력 확인(구독
  섹션·이전/다음 레터 내비게이션 마크업 정상 렌더, 200). Chrome 확장
  미연결로 실제 인터랙션(문장 선택 팝오버, 용어 툴팁 호버 등)까지의
  브라우저 확인은 못함.

## 2026-10-05 폴더 구조 개편 (파일 12개 이상 폴더를 용도별 하위 폴더로)
- `shared/ui/` → article · search · media · time-machine · list · form · notice · effects (icons는 기존)
- `shared/lib/` → date · media · content · auth (api·chat·seo·tracking·rss는 기존, 생성 파일 `webtoonCovers.generated.ts`는 생성기가 경로를 써서 루트 유지)
- `app/(economy)/_shared/components/` → article · format · icons (배럴 index.ts 유지)
- `features/news-feed/components/` → sections · cards, `features/timeline/components/` → chronicle · hub · day
- 새 파일은 가장 가까운 용도 폴더에 넣고, 한 폴더가 10개를 넘기면 다시 나눈다. 테스트는 `vitest`(`npm test`)로 순수 함수 단위만 다룬다

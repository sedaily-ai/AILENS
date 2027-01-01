# @ailens/mobile — AI LENS 네이티브 앱 (Expo)

Expo SDK 57 + expo-router. 모노레포 `apps/mobile`. 공유코드 `@ailens/{domain,auth,api-client,design-tokens}` 소비.
설계: `docs/architecture/apps-mobile-Expo-설계.md`, `auth-env-공유설계-Amplify.md`.

## 주요 경로

```
app/
├─ _layout.tsx          루트 Stack(탭 그룹 + 기사 상세)
├─ (tabs)/
│  ├─ _layout.tsx       하단 탭(홈/뉴스/에디터 톡/MY LENS/보관함)
│  ├─ index.tsx         지면 선택·대표 기사와 형식·같은 면 기사·MY LENS 생활경제·그 시절 이야기
│  ├─ discover.tsx      타임머신·날짜별 기사·분야별 탐색·카드뉴스·웹툰·영상·레터
│  ├─ character-chat.tsx 에디터 톡(웹)
│  ├─ mylens.tsx        MY LENS 생활경제(웹)
│  └─ me.tsx            보관함(관심사·저장한 글·읽은 기록)
├─ letter/              레터 목록과 상세
├─ timemachine.tsx      그때 그 시절(웹)
├─ listen/[slug].tsx    재생 중인 기사 팟캐스트와 대본
├─ webtoon/             카드뉴스와 기존 웹툰
├─ video/[slug].tsx     영상 전용 화면(자동 재생)
└─ article/[slug].tsx   기사 상세 — letters·lens 공용(딥링크 ailens://article/<id>)
src/
├─ auth/                configureAuth(Amplify+SecureStore), authProvider(authFetch), AuthContext(useAuth)
├─ components/          AsyncView(로딩·오류·재시도), PostCard, ArticleVideo(기사·영상 공용)
└─ lib/                 useAsync(abort·재시도), format
app.config.ts           번들ID ai.sedaily.lens, scheme ailens, extra(apiUrl 주입)
eas.json                development/preview/production + submit
```

## 실행 (의존 설치 후)

```
# 레포 루트에서(워크스페이스 설치)
npm ci
npm run build:packages
npm run check:mobile
# 앱 실행
npm run start --workspace @ailens/mobile   # 또는 cd apps/mobile && npm start
```

테스트는 Node 22.13 이상에서 실행한다. 아이콘은 Metro가 개별 파일로 묶는다. 타입 검사 명령은 tsconfig.check.json으로 같은 패키지의 아이콘별 선언을 읽는다.

## 콘텐츠와 출시 전 확인

- 앱은 기존 웹툰 채널의 상세 이미지 수를 기준으로 한 장 카드뉴스와 여러 컷 웹툰을 구분한다.
- 홈 듣기는 팟캐스트가 있는 기사 탭으로 이동한다. 기존 앱의 듣기 목록 링크는 홈으로 돌아간다.
- 기기에서 로그인 복귀, 음성 재생과 잠금 화면, 영상 전환, 카드 이미지 비율을 확인한다. 출시 서명은 [출시·서명 가이드](../../docs/architecture/apps-mobile-출시-서명-가이드.md)를 참고한다.

## 안 하는 것

- 옛 mobile-capacitor/ (웹뷰 셸) 는 이 앱으로 대체되어 삭제됨(git 기록에 남아 있음).
- 웹 UI 컴포넌트 재사용 금지(UI 는 네이티브 신규, 그 아래 @ailens/* 만 공유).

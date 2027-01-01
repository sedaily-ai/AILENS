# MY LENS 생활경제

생활경제는 `/mylens`에 있고 개인 보관함은 `/my-lens`에 있다. 생활경제 데이터 수집과 계정 저장은 기존 서비스가 담당한다.

## 화면을 열고 닫는 과정

1. 홈과 공통 메뉴의 Next Link가 `src/app/mylens/page.tsx`를 연다. 제호와 검색은 루트 레이아웃의 ServiceHeader가 유지한다. 메타 정보는 페이지에서, 분석 태그는 공통 레이아웃에서 관리한다.
2. 공통 LinkPrefetcher가 링크에 80ms 머물거나 포커스·터치할 때 공개 지표 요청을 시작한다. 절약 모드와 느린 회선은 제외한다. LivingDashboard.tsx는 5초 이내의 요청을 한 번 이어받고, 준비된 요청이 없으면 화면 코드와 공개 지표를 동시에 요청한다. `/mylens/data/live`는 정상 JSON만 브라우저에서 30초간 재사용하며 서버의 원천 조회 재검증 주기는 120초다. 지표 응답이 잘못되면 다시 시도할 수 있다. 계정 요청은 account/accountRequest.ts가 기존 쿠키 발급 호스트로 보내며 저장하지 않는다.
3. client/main.js가 화면을 초기화한다. 원래 문서 하나를 가정한 모듈들이 DATA와 상태를 직접 변경하므로 실행할 때마다 새 변수를 만든다. dashboard.html은 고정 마크업만 담는다. styles의 선택자는 Shadow DOM 안에서만 동작하며 공통 헤더의 테마를 변경하지 않는다. 방어 상세에서도 detail.css를 사용한다.
4. 새 창 이벤트는 client/scope.js의 listen으로 등록한다. 화면을 떠날 때 AbortController가 리스너를 해제한다. 비동기 코드가 대화상자나 다른 경로를 열기 전에는 signal.aborted를 확인한다. 계정이나 사용자가 입력한 조건을 공용 캐시에 넣지 않는다.

## 수정과 검증

- 관측값은 observations.js, 지역 조회는 town.js, 계산은 indicators/와 calculators.js, 기기 저장값은 state.js를 확인한다. 공용 카드와 최근 기록은 src/features/living-economy에서 관리한다.
- service/frontend에서 `npm run dev` 또는 `npm run build`를 실행하면 scripts/build-living.mjs가 대시보드 모듈과 기사 임베드 스크립트를 생성한다. 개발 중 마크업, 스타일, client 모듈 수정 후 `node scripts/build-living.mjs`로 다시 생성한다. dashboard.generated.js와 public/mylens/embed/lens-card.js는 빌드 산출물이다.
- `bash scripts/check.sh`로 타입, 린트, 순환 의존성, 데이터 계약을 검사한다. 홈과 타임머신 사이에서 여러 번 이동하며 지표, 달력, 조건 편집, 뒤로가기, 지연 및 오류 복구를 확인한다. 실제 로그인은 승인된 운영 출처에서만 가능하다.

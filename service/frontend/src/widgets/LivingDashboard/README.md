# MY LENS 생활경제

AI LENS의 웹 빌드 하나에서 홈, 기사, 생활경제 화면을 제공한다. MY LENS의 수집 주기와 계정 저장소는 독립적으로 유지한다. 기존 개인 보관함 /my-lens와 생활경제 /mylens를 구분한다.

## 수정 위치

- src/app/mylens/route.ts는 공개 관측값과 HTML을 결합한다. 문서 전체를 반환하므로 진입 링크에 일반 a 요소를 쓴다. Next 레이아웃을 거치지 않는 이 문서의 메타와 분석 태그는 dashboard.html과 document.ts에서 관리한다.
- client/main.js가 화면을 초기화한다. 관측값은 observations.js, 지역 조회는 town.js, 카드 계산은 indicators/와 calculators.js, 조건과 저장값은 state.js에서 관리한다. 화면에 표시할 값이 없으면 availability.js의 미확인 상태를 사용한다.
- src/features/living-economy 안에서 server/feeds.ts가 공개 JSON 경로와 캐시를 제한한다. cards는 기사와 대시보드의 공용 계산기다. 계정 요청은 account/accountRequest.ts를 거쳐 기존 쿠키 발급 호스트로만 보낸다.
- 로그인, 저장 내역, 방어 상세는 src/app/mylens 하위 Next 페이지다. UI 변경은 이 저장소에서 한다. MY LENS 저장소의 구 화면은 주소 전환 전까지 유지한다.

## 실행과 검증

service/frontend에서 npm run dev 또는 npm run build를 실행하면 scripts/build-living.mjs가 두 번들을 만든다. 개발 중 클라이언트 모듈 수정 후에는 node scripts/build-living.mjs를 다시 실행한다. 생성된 dashboard.js와 embed/lens-card.js는 커밋하지 않는다.

bash scripts/check.sh로 타입, 린트, 순환 의존성 및 데이터 계약 테스트를 확인한다. 배포본에는 dashboard.html과 public/mylens가 모두 필요하다. 익명 화면은 수집 지연 및 누락 상태도 확인한다. 로그인은 승인된 운영 출처에서만 허용한다. 브라우저에만 있던 이전 출처의 저장값은 자동 승계되지 않는다.

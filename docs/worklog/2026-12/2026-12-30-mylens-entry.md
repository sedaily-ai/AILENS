# 2026-12-30 AI LENS 생활경제 통합

## 배경
온신협 출품 전 홈과 MY LENS를 통합한다. MY BODY는 제외한다.

## 한 것
main 9d0d142f의 #402~404를 보존하고 MY LENS 9c95bcb의 화면과 계산기를 기능별로 분리했다. 홈 카드 두 장, 영상, 타임머신, 질문 안내, 정정 메일, 공유 이미지와 검색 안내를 정리했다. 공개 CMS 재측정은 scripts/measure-publication.mjs를 사용한다. 웹 빌드와 502개 테스트가 통과했다.

## 결정
웹은 기존 모노레포에서 한 번 빌드한다. 수집과 계정은 기존 서비스에 둔다. 상세 구조는 service/frontend/src/widgets/LivingDashboard/README.md를 참고한다.

## 다음
변경 승인 후 계정 API와 CSP를 반영하고 실기기에서 저장, 로그인, GA4, 재생을 검증한다. 301은 별도 승인 후 적용한다.

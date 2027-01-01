# apps/admin — AI LENS 관리자 콘솔

Next.js — 프롬프트 드로어, CMS 글 수동 업로드/발행 등 운영자용 화면.

## 개발

이 폴더에서 별도 잠금 파일로 설치합니다. 공개 웹과 함께 실행할 때는 관리자 포트를 3001로 지정합니다.

```bash
npm ci
npm run dev -- --port 3001
```

[실행 스크립트](package.json)는 개발과 빌드에 webpack을 씁니다. 한글 경로에서 발생했던 Turbopack 오류를 피하기 위한 설정입니다. 편집·삭제를 시험하기 전에 이 폴더의 `.env.local`에서 `NEXT_PUBLIC_ADMIN_API_BASE_URL`과 `NEXT_PUBLIC_ADMIN_WS_URL`이 개발용 서버를 가리키는지 확인하세요.

## 편집기에서 수정할 위치

| 작업 | 담당 파일 |
|---|---|
| 텍스트·웹툰 편집기의 입력창, 한글 조합과 전송 | [PromptComposer.tsx](src/components/PromptChatLab/PromptComposer.tsx) |
| 기사·영상·웹툰 목록의 필터와 일괄 삭제 | [useChannelList.ts](src/components/ContentTable/useChannelList.ts) |
| 편집기 좌우 폭과 발행 설정 높이, 접힌 패널 측정 | [usePanelLayout.ts](src/components/PromptChatLab/usePanelLayout.ts) |
| 웹툰 테스트 추가·복원, 검토와 설정 적용 | [WebtoonCutGenerator.tsx](src/components/WebtoonCutGenerator/WebtoonCutGenerator.tsx) |
| 발행 설정에서 생성한 이미지와 미리보기 | [WebtoonProductionCutGrid.tsx](src/components/WebtoonCutGenerator/WebtoonProductionCutGrid.tsx) |
| 두 화면의 공통 모델 선택, 컷 입력과 다운로드 | [CutGrid.tsx](src/components/WebtoonCutGenerator/CutGrid.tsx) |
| 컷 복원, 스토리보드 연결, 요청과 응답 처리 | [cutSlots.ts](src/components/WebtoonCutGenerator/cutSlots.ts) |

웹툰 편집기의 여러 테스트는 같은 컷 번호를 쓰므로 응답의 `test_id`와 컷 번호를 함께 확인한다. 발행 설정에는 `production`을 쓴다. 소켓 전송은 클릭 처리에서 한 번만 실행하고 상태 갱신 함수는 이전 값으로 다음 상태만 계산한다.

`npm test`로 [목록과 컷 동작](tests/)을 확인할 수 있다. 테스트의 소켓과 삭제 요청은 모의 함수로 처리한다. 화면까지 바꿨다면 `npm run lint`와 `npm run build`도 실행한다.

## 배포 흐름

[PR 검사](../../.github/workflows/ci-admin-frontend.yml)에서 테스트·린트·빌드를 확인합니다. main에 대상 변경이 들어가면 [관리 화면 배포](../../.github/workflows/deploy-admin-frontend.yml)가 린트와 빌드를 거쳐 정적 파일을 S3에 올리고 CloudFront 캐시를 무효화합니다. [관리 API](../../.github/workflows/deploy-admin-api.yml)는 별도로 배포됩니다.

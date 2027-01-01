# AI LENS 공개 웹

[루트의 첫 웹 작업](../../README.md#첫-웹-작업)을 따라 의존성을 설치하고 공용 패키지를 빌드한 뒤 루트에서 `npm run dev:web`을 실행합니다. 기본 주소는 http://localhost:3000 입니다.

[API 클라이언트](src/shared/config/apiClient.ts)의 기본 연결 대상은 운영입니다. 개발용 API를 쓰려면 이 폴더의 `.env.local`에 `NEXT_PUBLIC_API_URL`과 `NEXT_PUBLIC_CMS_API_URL`을 설정하고 서버를 다시 시작합니다. 브라우저에 공개되는 변수에는 비밀 값을 넣지 않습니다.

## 화면을 고칠 때

- [홈](src/app/page.tsx)에서 경로와 데이터 흐름을 따라가고, 지면 배치와 순서는 [지면 안내](src/features/news-feed/components/sections/paper/README.md)에서 찾습니다.
- [구조 규칙](CLAUDE.md)에 따라 다른 기능의 내부 파일을 직접 가져오지 않습니다. 웹과 앱이 함께 쓰는 규칙은 [공용 패키지](../../packages/)를 확인합니다.
- [실행 스크립트](package.json)는 개발에 Turbopack, 배포 빌드에 webpack을 사용합니다. 빌드에서만 생기는 오류는 이 폴더에서 `npm run build`로 재현합니다.

## 배포 흐름

[공개 웹 배포](../../.github/workflows/deploy-frontend.yml)는 main의 대상 변경에 대해 검사와 ARM 이미지 빌드를 진행합니다. 정적 파일 보존과 이미지 게시 후 [현재 버전 확인](scripts/current-web.sh)을 거쳐 ECS Fargate에 반영합니다. 더 최신 배포가 있으면 이전 버전의 반영을 건너뜁니다. 적용 경로는 [배포 지도](../../docs/architecture/배포_스크립트_지도.md)를 참고하세요.

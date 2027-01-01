# 서울경제 AI LENS

서울경제 기사를 레터, 카드뉴스·웹툰, 팟캐스트, 영상으로 발행하고 웹과 앱에서 보여 주는 저장소입니다.

처음 합류했다면 [웹 실행과 첫 테스트](#첫-웹-작업)부터 시작하세요. 앱과 관리자는 아래 표에서 각자 실행 안내로 바로 이동할 수 있습니다. 작업을 나눌 때는 [개발 원칙](docs/architecture/개발원칙.md), 리뷰할 때는 [PR 양식](.github/pull_request_template.md)을 참고하세요.

## 폴더 구조

| 폴더 | 역할 |
|---|---|
| [apps](apps/) | 독자 웹 `web`, 편집 도구 `admin`, Expo 앱 `mobile` |
| [services](services/) | 기사·레터 `content-api`, 편집·생성 요청 `admin-api`, 계정·타임라인 등 `user-api` |
| [packages](packages/) | 웹과 모바일이 함께 쓰는 도메인 규칙, API 호출, 인증, 디자인 토큰 |
| [pipelines](pipelines/README.md) | 기사 수집·선정, 콘텐츠 생성, 검수와 발행 |
| [infra](infra/README.md) | 배포 진입점과 워크플로 위치 |
| [scripts](scripts/) | 개발·운영 보조 명령 |

이전 경로로 작업하던 분은 [경로 변경표](docs/architecture/모노레포-경로-전환.md)에서 새 위치를 확인하세요. 웹과 모바일은 루트에서 설치합니다. 관리자 화면은 `apps/admin`에서 자체 잠금 파일을 사용합니다.

## 어디를 고치나요?

| 작업 | 처음 열 파일 또는 폴더 | 확인할 곳 |
|---|---|---|
| 웹 홈의 기사 순서와 지면 모양 | [홈 진입점](apps/web/src/app/page.tsx) · [지면 구성](apps/web/src/features/news-feed/components/sections/paper/README.md) | [지면 선택 규칙](apps/web/src/features/news-feed/lib/paperSections.ts) |
| 기사 상세와 검색 노출 | [공통 기사 화면](apps/web/src/app/%28economy%29/_shared/lensArticlePageShared.tsx) · [사이트맵](apps/web/src/app/sitemap.ts) | [SEO 모듈](apps/web/src/shared/lib/seo/) |
| 모바일 화면과 기사 재생 | [앱 안내](apps/mobile/README.md) · [기능별 화면](apps/mobile/src/features/) | [앱 테스트](apps/mobile/tests/) |
| 웹·앱 공용 규칙 | [domain](packages/domain/) · [api-client](packages/api-client/) · [auth](packages/auth/) · [형식별 색상](packages/design-tokens/src/index.ts) | 웹과 앱을 함께 검사 |
| CMS 기사 저장·조회 | [공개 조회](services/content-api/main.py) · [저장](services/content-api/routes_admin_posts.py) | [CMS API 검사](.github/workflows/ci-cms-api.yml) |
| 독자 서비스 API | [서비스 백엔드](services/user-api/) | tests와 common/tests |
| 편집 도구 | [관리 화면과 편집기 안내](apps/admin/README.md) · [관리 API](services/admin-api/) | [화면 검사](.github/workflows/ci-admin-frontend.yml) · [API 검사](.github/workflows/ci-admin-api.yml) |
| 자동 발행 | [지면](pipelines/frontpage_auto/) · [주요 기사](pipelines/mustknow_auto/) · [이슈 레터](pipelines/issueletter_auto/) | [발행 검사](.github/workflows/ci-pipeline.yml)와 해당 기능 테스트 |
| 설정과 운영 이력 | [리소스 정본](config/resources.env) · [문서 지도](docs/README.md) | [최근 작업 기록](docs/worklog/) |

## 첫 웹 작업

CI와 같은 Node 22 계열에서 22.13 이상과 npm을 사용합니다. 다음 명령은 Bash 기준입니다. 웹만 개발하면 루트에서 필요한 워크스페이스만 설치합니다. 웹과 앱을 함께 개발하면 첫 줄 대신 루트에서 `npm ci`를 실행합니다.

```bash
npm ci -w apps/web -w @ailens/domain -w @ailens/api-client -w @ailens/auth -w @ailens/design-tokens
npm run build:packages
npm run check:web -- src/features/news-feed/lib/paperSections.ts
npm run dev:web
```

[로컬 홈](http://localhost:3000)에서 지면 탭을 바꿔 보세요. **API 기본값은 운영 주소입니다.** 로컬에서 발행·수정·삭제를 시험하기 전에 [API 설정](apps/web/src/shared/config/apiClient.ts)과 연결 대상을 확인하세요.

예를 들어 홈에 기사가 네 건만 나오는 이유를 찾으려면 [지면 선택 함수](apps/web/src/features/news-feed/lib/paperSections.ts)의 `pickSection`과 [옆의 테스트](apps/web/src/features/news-feed/lib/paperSections.test.ts)를 엽니다. 날짜, 노출 순서, 최대 건수를 함께 볼 수 있습니다. 위 검사 명령은 해당 파일을 린트하고 관련 테스트를 찾습니다. 화면 배치는 [지면 안내](apps/web/src/features/news-feed/components/sections/paper/README.md)에서 찾습니다.

- 웹 실행과 빌드가 다르게 동작하면 [공개 웹 안내](apps/web/README.md)를 확인하세요.
- 관리자는 `apps/admin`의 별도 잠금 파일을 사용합니다. [관리자 실행과 편집기 구조](apps/admin/README.md)를 확인하세요.
- Python 서비스는 [개발 원칙의 검사 표](docs/architecture/개발원칙.md#python-서비스-검사)에서 작업 폴더와 명령을 확인하세요.

## 수정하면서 확인하기

| 언제 | 루트에서 실행할 명령 | 범위 |
|---|---|---|
| 파일 하나를 편집할 때 | `npm run check:web -- src/features/news-feed/lib/paperSections.ts` | 웹 폴더 기준 경로를 받아 린트와 관련 테스트 실행 |
| 웹 변경이 여러 개일 때 | `npm run check:web -- --changed` | 현재 HEAD와 다른 웹 파일, 스테이징한 파일과 새 파일 포함. 삭제·설정·CSS 변경은 전체 검사 |
| 웹 PR을 준비할 때 | `npm run check:web` | 웹 타입·린트와 웹·공용 도메인 테스트 병렬 실행 |
| 공용 도메인 테스트만 확인할 때 | `npm test -w apps/web -- ../../packages/domain/src` | 웹 Vitest에서 공용 도메인 테스트 실행 |
| 앱을 수정했을 때 | `npm run check:mobile` | 앱 타입 검사와 단위 테스트 |
| 공용 패키지가 바뀌었을 때 | `npm run build:packages` 후 웹·앱 전체 검사 | 네 패키지의 dist 갱신 |
| 서버 렌더링이나 빌드 구성을 수정했을 때 | `npm run build -w apps/web` | 운영용 웹 빌드를 로컬에서 확인 |

파일 지정 검사와 `--changed`는 웹 작업용입니다. 빠른 검사에서는 전체 타입 검사를 생략합니다. 관련 테스트가 0개라면 필요한 테스트를 직접 실행하거나 회귀 테스트를 추가하세요. 공용 패키지만 바뀐 경우에는 `--changed`가 그 변경을 찾지 못합니다.

## 함께 작업하기

1. [개발 원칙](docs/architecture/개발원칙.md)에 따라 작업 브랜치를 만들고 수정 위치와 영향 범위를 확인합니다.
2. [PR 양식](.github/pull_request_template.md)에 재현 경로, 검증 결과와 남은 위험을 적습니다. 변경 이유와 인수인계 내용은 [작업 기록](docs/worklog/README.md)에 남깁니다.
3. `main` 병합은 변경 경로에 따라 운영 배포를 시작할 수 있습니다. [배포 대상과 예외](docs/architecture/배포_스크립트_지도.md)를 확인하세요. AWS 비용이 발생할 수 있는 작업은 계획 전에 [비용 태깅 규칙](docs/architecture/비용태깅_규칙.md)을 먼저 읽습니다.

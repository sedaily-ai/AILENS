# 배포 진입점

main 반영 시 변경 경로에 따라 [GitHub Actions](../.github/workflows/)가 배포합니다. 실제 실행 조건과 예외는 [배포 지도](../docs/architecture/배포_스크립트_지도.md)를 확인하세요.

| 영역 | 배포 스크립트 |
|---|---|
| 웹 | [ECS](../apps/web/deploy.sh) · [컨테이너 구성](../apps/web/Dockerfile) |
| 관리자 | [화면·API 통합 명령](deploy-admin.sh) · [화면](../apps/admin/deploy-admin.sh) · [API](../services/admin-api/deploy-admin-api.sh) |
| 콘텐츠 API | [EC2](../services/content-api/deploy.sh) |
| 독자 API | [Lambda](../services/user-api/deploy.sh) |
| 자동 발행 | [워크플로](../.github/workflows/deploy-pipeline.yml) |

기존 `admin/deploy-*.sh`는 같은 인자로 통합 명령을 호출합니다. 서비스별 배포 파일은 해당 소스와 함께 관리합니다. 운영 리소스 값은 [공용 설정](../config/resources.env)에서 읽습니다.

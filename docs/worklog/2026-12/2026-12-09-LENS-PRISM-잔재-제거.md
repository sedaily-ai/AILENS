# 2026-12-09 LENS에서 PRISM 영상 잔재 제거 — 허브 이관 마무리

작성: 영광님 요청으로 Kiro가 작성
관련: 브랜치 `chore/lens-admin-remove-prism`(기준 `chore/lens-fast-deploy` 00e78c82), 허브 기록 `AI-contents/docs/worklog/2026-12-09-prism-render-own-iam-roles.md`

## 배경

영광님 요청 원문:

> "지금.. 콘텐츠 ai 허브.. 쪽으로 이관한거.랑.. 렌즈쪽에 붙은거.. 분리된거 맞나요??"
> "넵 근본적으로 해야하는거.. 전체적으로 다 작업하세요."
> "기사 파일을 올리는거?? 그건 뭐자ㅣ?? 사용중인거? 실사용 없으면.. 폐기."

PRISM 영상(영문 프리즘 SG1~SG8, 영문 1면 PG1~PG4)은 2026-12-06부터 콘텐츠 허브가 자동 제작한다(규칙 `sedaily-prism-video-auto`, 이미지 `ai-contents-prism-video`). LENS에는 이관 전 코드가 그대로 남아 있었다.

## 운영에서 같이 쓰던 것과 처리 [사실]

| 항목 | 12/8 확인 | 처리 |
|---|---|---|
| 허브 렌더 작업·실행 역할 | LENS `sedaily-lens-frontpage-auto-task-role`·`-execution-role` 공유 | 허브 스택에 `sedaily-prism-render-task-role`·`-execution-role` 신설(12/8 23:05 KST), 태스크 정의 render 8·clip 4 |
| LENS 역할의 허브 권한 | 허브 프로필 4개, prism-youtube·dailymotion 시크릿, SNS `prism-batch-notify` | 운영 정책에서 제거(12/8 23:12, 백업 `iam-backup-sedaily-lens-frontpage-auto-task-role-frontpage-auto-access-20261208-231242.json`), 저장소 `frontpage_auto/task-policy.json`도 같게 |
| 렌더 이미지 | 허브는 12/8부터 자체 이미지 | 없음 |
| Remotion 함수·사이트 | 허브·LENS가 `ailens-video-lab`, `-doc` 사이트 공유 | **남김**(아래) |

## 폐기한 기능과 근거

| 기능 | 마지막 사용(admin Lambda 로그, 30일) | 허브 대응 | 결정 |
|---|---|---|---|
| CMS "PRISM 제작": 기사 파일을 올려 그룹·날짜를 정해 수동 일괄 제작(`POST /admin/prism-batch`) | 11/17 02:28 UTC(11/9~11/17 11회). 자동 제작 이후 없음 | 없음(허브는 자동 제작·개별 기사 숏폼) | 폐기(영광님 결정) |
| 프롬프트 실험실 PRISM 탭(대본 채팅·시험 카드·영어 성우) | 12/6 14:38 KST 조회만(이관 중), 시험 제작 없음 | 허브 프롬프트·성우 화면 | 폐기 |
| 매일 자동 제작(`_prism_auto` 분기, `prism_schedule`) | 규칙 `sedaily-lens-prism-auto` 12/6부터 DISABLED | 허브 스케줄러 | 삭제 |
| 배치 목록·재시도·프롬프트 3종·성우·재생목록 | - | 허브에 있음 | 삭제 |

## 지운 것

- admin(서브에이전트 작업, 검증 후 이 커밋에 포함): 파일 8개 삭제(`routes/prism_batch.py`, `routes/prism_schedule.py`, 테스트 2개, `prism-batch/page.tsx`, `lib/prismBatch.ts`, `PrismApplyModal.tsx`, `PrismScenePromptStep.tsx`), 21개 수정(`handler.py`의 PRISM 라우트 3개와 `_prism_auto`, `chat_ws.py` PRISM 대본 변환, `prompts.py` prism 분류, 사이드바 메뉴, `adminClient.ts` API 5개, 프롬프트 실험실 PRISM 분기, `deploy-admin-api.sh`의 pipelines PRISM 파일 복사).
- pipelines: 파일 26개 삭제
  - 모듈 13개: `video/prism_auto·prism_batch·prism_notify·prism_paper·prism_thumbnail·youtube_upload·dailymotion_upload·seo_description·title_seo·en_links·shorts_compose·shorts_thumbnail·doc_plan.py`
  - 테스트 10개, 스크립트 3개(`scripts/prism_*.py`)
- 수정
  - `video/render_from_script.py`: `--prism-*` 인자와 일괄 제작 분기, `plan`·`composition`·`out_name` 인자 제거. `--script-s3-key` 필수.
  - `video/generate_script.py`: PRISM 아이콘·스티커 목록, `demote_incomplete_stats`, `_stat_incomplete` 제거.
  - `common/video_settings.py`: `prism-settings` 성우 목록·영어 보이스·`settings_category_for` 제거.
  - `common/bedrock_models.py`: 별칭 `prism_script`, `prism_scene` 제거. `test_bedrock_models.py`의 frontpage 필요 목록에서 `prism_scene` 제거.
  - `.github/workflows/ci-pipeline.yml`, `deploy-pipeline.yml`: video 테스트를 한 번에 돌림. 남은 테스트가 `test_date_issues.py` 하나라 `--ignore=test_date_issues.py` 실행이 "no tests ran"(종료 코드 5)으로 CI를 깨뜨린다.

## Remotion 화면(2단계, 같은 날 00:00 이후)

처음에는 허브 렌더가 Remotion 사이트 `ailens-video-lab`·`ailens-video-lab-doc`(버킷 `remotionlambda-useast1-criescup5q`)를 LENS와 같이 써서 PRISM 화면을 남겼다. 허브가 전용 사이트 `ai-contents-prism-video`로 옮긴 뒤(허브 커밋 `bf9e736`, 이미지 `git-bf9e736`, 허브 기록 `2026-12-09-prism-own-remotion-site.md`) 지웠다.

| 항목 | Before | After |
|---|---|---|
| `src/prism/`(8개), `src/doc/`(5개) | PRISM·다큐 틀 화면 | 삭제 |
| `public/3d`(2.2MB), `public/doc`(304KB) | PRISM 스티커·다큐 효과음 | 삭제 |
| `src/Root.tsx` | 7개 화면 등록(`AiPrismHorizontal`, `DocHorizontal`, `DocVertical` 포함) | 4개(가로·세로 뉴스, 종이 질감) |
| `src/lib/schema.ts` | PRISM 장면·효과·스티커·아이콘 필드, 테마 `prism`, `PRISM_COMPOSITION_ID` | 삭제. 컷 `paper`는 종이 질감 테마가 아는 `PAPER_NAMES`만 받는다(그 밖의 값은 원래도 무시됨) |
| `scripts/render-lambda.ts` | `--plan`·`--composition`(다큐 틀), `SERVE_URL_DOC`, PRISM 프레임 계산 | 삭제. 사이트는 `ailens-video-lab` 하나 |

- 이 변경은 저장소 코드만 바꾼다. S3의 기존 사이트(`ailens-video-lab`, `-doc`)는 그대로다. LENS CMS 영상 랩이 쓰는 `ailens-video-lab`은 다음에 화면 코드를 고칠 때 다시 배포하면 된다.
- 허브 PR #4(`render-lambda.ts` 사이트 주소)가 병합되기 전에 허브가 main에서 이미지를 다시 만들면 다큐 렌더가 옛 `ailens-video-lab-doc`으로 돌아간다. 그 사이트는 지우지 않았으므로 렌더는 된다.
- 그 밖에 아직 같이 쓰는 것: 미디어 버킷 `sedaily-mbti-cms-media-dev`(허브 상태·영상 `media/prism-batch` 등), Remotion 함수·버킷, Bedrock VPC 엔드포인트 `vpce-0a3db42bd30a484d1`, 서브넷·보안그룹.

| 검증 | 방법 | 결과 |
|---|---|---|
| 타입 | `npx tsc --noEmit` | 오류 0 |
| 화면 동일성 | 지우기 전(`80ba98e6`)·후 코드로 `remotion still`(45프레임) | `NewsVideo-Horizontal`·`-Vertical`·`-Paper` SSIM 모두 1.000000 |
| video 테스트 | pytest | 20 passed |

## 검증

| 항목 | 방법 | 결과 |
|---|---|---|
| pipelines 테스트 | 폴더별 pytest | common 111, webtoon 30, mustknow_auto 19, discovery 3, video 20 통과 |
| admin backend | `admin/backend`에서 pytest | 188 통과(지운 PRISM 테스트 27건만큼 감소, 새 실패 0) |
| admin frontend | `tsc --noEmit`, eslint | 오류 0, 경고 2(손대지 않은 파일) |
| 정적 검사 | pyflakes | 경고 0 |
| 남은 참조 | `git grep -i prism -- pipelines admin`(src·render-lambda 제외) | 주석·테스트 문자열만 |

## 배포와 되돌리기

- 이 브랜치는 PR #315(`chore/lens-fast-deploy`)에 합친다. 병합하면 `deploy-pipeline.yml`(이미지), `deploy-admin-api.yml`·`deploy-admin-frontend.yml`(CMS)이 main 기준으로 배포한다.
- 꺼진 규칙 `sedaily-lens-prism-auto`는 admin Lambda를 `{"_prism_auto": {}}`로 부르도록 남아 있다. 꺼져 있어 호출은 없지만, 실수로 켜면 분기가 없어 비정상 이벤트로 처리된다. 영광님이 지운다:
  - `aws events remove-targets --rule sedaily-lens-prism-auto --ids admin-api --region us-east-1`
  - `aws events delete-rule --name sedaily-lens-prism-auto --region us-east-1`
  - `aws lambda remove-permission --function-name sedaily-mbti-admin-api-dev --statement-id prism-auto-eventbridge --region us-east-1`
- 되돌리기: 이 커밋 revert. 운영 IAM은 백업 파일로 되돌린다.

## 확인 못 한 것

- admin frontend `next build`(무거워 생략), 화면 실제 확인.
- 허브 렌더의 새 역할 첫 실제 렌더(12/9 09:00 KST 이후 `/ecs/sedaily-prism-video`에서 AccessDenied 0건 확인 필요).

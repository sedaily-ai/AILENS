# CLAUDE.md

## 작업 시작 전 확인

- 정본 저장소: `https://github.com/sedaily-ai/AILENS.git`(하이픈 없음). 기준 폴더는 `2_ai_lens/dev`이고, `git remote -v` 로 확인한다.
- 옛 체크아웃 `dev`/`dev2` 이중 구조는 정리됐다. 과거 `AI-LENS`(하이픈) 저장소는 쓰지 않는다. 2026-08-06 에 낡은 체크아웃에서 배포해 운영 코드를 덮어쓴 사고가 있었다(경위: [`docs/worklog/2026-08/2026-08-06-dev-dev2-checkout-incident.md`](docs/worklog/2026-08/2026-08-06-dev-dev2-checkout-incident.md)).
- 배포 스크립트는 현재 작업 디렉터리 내용을 그대로 올리므로, 실행 전에 `git log`/`git status` 와 최근 worklog 로 다른 곳에서 더 최근에 배포된 것이 없는지 확인한다.
- 리소스 이름·ID 정본은 `config/resources.env`, 모델 ARN 정본은 `pipelines/common/bedrock_models.py`. 스크립트·코드에 복사하지 않는다.
- 코드·설정·이름의 기준은 [`docs/architecture/개발원칙.md`](docs/architecture/개발원칙.md).

구조가 궁금하면: `docs/README.md`(문서 지도), `docs/architecture/배포_스크립트_지도.md`(배포 스크립트), `docs/worklog/`(변경 경위), `admin/frontend/CLAUDE.md`(admin 규칙).

## AWS 리소스·Bedrock 을 건드리기 전에 — 비용태깅 규칙

[`docs/architecture/비용태깅_규칙.md`](docs/architecture/비용태깅_규칙.md) 를 먼저 읽는다.
**리소스를 만들거나 Bedrock 을 호출하는 작업이면 예외 없이 해당된다.**

요약만 적어두면:

- **`modelId` 에 베어 모델 ID(`us.anthropic.*` · `anthropic.claude-*` · `amazon.nova-*`)를
  넣지 않는다.** 태그가 붙을 자리가 없어 100% 미태깅으로 샌다. application inference profile
  ARN 을 경유한다. 이 레포는 이 문제로 **W22 에 주당 약 $1,156 을 미지정으로 흘린 전례**가 있고
  (`constants.py` `BEDROCK_MODEL_ID_OPUS` 주석), Opus 만 고쳐져 Haiku·Sonnet·Nova·챗봇 경로는
  아직 베어다.
- **2026-09-30까지 AI LENS 전체의 `Service` 기본값은 `atlas4`.** 기존 113개도 2026-08-24
  이관 완료됐고, 9/30에 `lens`로 원복한다. 2026-10-01 이후 신규는 `lens`를 쓴다.
  최종 크레딧 적격성은 이테크가 판정하므로 `atlas4=AI LENS 전체`임을 매핑표에 명시한다.
- **태그는 소급되지 않는다.** 일회성·단발 작업은 기회가 한 번뿐이므로 **착수 전에** 붙인다.
- 태그 값을 스크립트 사본마다 하드코딩하지 않는다 — 변수 한 곳으로 뺀다. 배포가 덮어쓴 전례가 있다.

## 여러 터미널에서 빠르게 개발하기

- 동시 작업은 최신 `origin/main`에서 시작한 작업별 브랜치와 별도 `git worktree`로 분리한다. 작업 중인 다른 터미널의 파일을 커밋하거나 배포하지 않는다.
- 웹 화면을 수정하는 동안에는 로컬 미리보기를 유지한다. 문구와 CSS는 해당 화면을 확인하고, 코드 변경은 `service/frontend`에서 `bash scripts/check.sh src/수정파일.tsx`로 변경 파일 린트와 관련 테스트를 실행한다. 필요한 기능 테스트가 선택되지 않으면 해당 테스트를 직접 실행한다.
- 웹 전체 확인은 공용 패키지를 빌드한 뒤 `bash service/frontend/scripts/check.sh`로 타입·린트·테스트를 병렬 실행한다. 로컬 전체 빌드는 빌드 설정·서버 렌더링 변경이나 오류 재현에 필요한 경우에 한다. 일반 수정은 PR 검사와 main의 운영 빌드를 활용한다.
- 백엔드는 해당 기능 테스트부터 실행한다. 공용 모듈·DB·인증 변경은 영향을 받는 서비스의 검사도 실행한다.

## PR과 배포

- 원격 푸시와 PR, 병합은 사용자 승인 범위에서 진행한다. 이미 승인받은 같은 작업은 다시 묻지 않는다. 팀이 볼 변경은 작업 브랜치에서 main 대상 PR을 만들고 본문에 이유·변경·영향 범위를 적는다.
- 웹 전용 커밋의 발행과 병합까지 승인되면 루트에서 `bash scripts/ops/ship-web.sh <본문파일>`을 실행한다. 본문 파일은 저장소 밖에 둔다. 이 명령은 현재 브랜치만 푸시하고 PR을 열어 검사한 커밋을 병합한다. 병합 전까지 로컬 프로세스가 필요하다. 충돌·실패 시 원인을 수정한다. 정책이나 검사를 우회하지 않는다.
- 여러 서비스나 워크플로 변경은 PR에서 해당 검사를 모두 확인하고 병합한다. main 병합 후에는 GitHub Actions가 해당 서비스를 배포한다. 같은 변경을 로컬에서 중복 배포하지 않는다. 수동 복구가 필요할 때만 운영 배포 상태와 최신 버전을 먼저 대조한다.
- 웹은 빌드와 운영 교체가 분리되어 있다. 뒤에 병합된 웹 변경으로 배포가 생략되면 후속 실행까지 확인한다. 운영 반영 여부는 실제 서비스와 배포 결과로 확인한다.

## worklog는 요청 없이도 기본으로 남긴다

`docs/README.md`의 worklog 규칙(경로 `docs/worklog/YYYY-MM/YYYY-MM-DD-주제.md`,
템플릿 `docs/worklog/_TEMPLATE.md` — 배경/한 것/결정/다음 4섹션)은 원래
"세션 마무리하면서 사용자가 요청하면" 남기는 걸로 돼 있었다. **2026-08-06부터는
기본값으로 바꾼다** — 사용자가 "worklog 남겨줘"라고 말하지 않아도, 의미 있는
변화(코드 머지, 인프라 변경, 방향 결정, 조사로 알게 된 중요한 사실)를 만든
세션은 마무리 시점에 알아서 worklog를 남긴다. 같은 날 같은 주제면 새 파일
대신 기존 파일에 이어 쓴다. 사소한 질의응답이나 되돌린 실험처럼 남길 게
없는 세션은 당연히 생략한다.

# 2026-12-08 LENS 미사용 Bedrock 프로필 23개 — 삭제 전 확인 목록

작성: 영광님 요청으로 Kiro가 작성
관련: `2026-12-08-LENS-비용-태그-누락-보강.md`(미사용 표시), `docs/architecture/비용태깅_규칙.md` §9

## 배경

영광님 요청 원문:

> "sedaily-lens-prism-auto 규칙을 삭제해줘, 미사용 23개 프로필의 삭제 전 확인 목록(정책·코드 참조)을 만들어줘"
> "미사용인건.. 나중엔 삭제도 해야한느데."

`Status=unused`를 단 Bedrock 프로필 23개(`Project=Sedaily-LENS`)에 대해, 삭제해도 되는지 판단할 근거를 모았다.
**이 문서는 확인 목록이며 삭제는 하지 않았다.** 삭제하면 같은 ARN을 되살릴 수 없다(새로 만들면 ID가 달라진다).

## 확인 방법

| 항목 | 방법 | 범위 |
|---|---|---|
| 마지막 호출일 | CloudWatch `AWS/Bedrock` `Invocations` 일 합계, 최근 90일 | 23개 전부(30일 내 호출 0건은 앞서 확인) |
| 라이브 IAM 참조 | 역할의 인라인 정책과 붙은 고객 관리형 정책에서 프로필 ID 검색 | 역할 122개(이름에 lens·mbti·prism·instagram·bedrock 등 포함, 전체 638개 중). 나머지 역할은 확인하지 않음 |
| 저장소 정책 | `task-policy.json` 등 정책 파일에서 ID·이름 검색 | AILENS, 허브(`12_aicontents`) 저장소 전체 |
| 저장소 코드 | 코드에서 ID·이름 검색 후 주석·독스트링과 실사용 줄을 구분 | 위와 같음 |

## 요약

- 바로 삭제 가능 9개: 라이브 IAM·정책·코드 어디에도 참조가 없다.
- 정책 정리 후 삭제 10개: IAM 허용 목록에만 남아 있다. 허용 목록에서 먼저 뺀다.
- 코드 수정 후 삭제 4개: 코드가 이 프로필을 실제로 가리킨다(관리자 실험 드롭다운, 이미지 모델 등록부, 허브 사본).
- 마지막 호출은 가장 최근이 2026-11-03(`opus-5` 계열), 나머지는 9월~10월이다. 지난 30일 호출 0건.

## 목록

| 프로필 | 리전 · ID | 마지막 호출(90일 내) | 라이브 IAM(역할) | 저장소 정책 | 코드(실사용) | 선행 작업 |
|---|---|---|---|---|---|---|
| **바로 삭제 가능 (9개)** | | | | | | |
| `lens-audit-opus-5-5` | us-east-1 · `zg5mid57xa3b` | 2026-10-09 | - | - | - | - |
| `lens-poc-haiku-4-5` | us-east-1 · `yp6y5rbvb2a1` | 2026-10-08 | - | - | - | - |
| `lens-poc-opus-5-5` | us-east-1 · `nlnptoi66r0v` | 2026-10-08 | - | - | - | - |
| `lens-poc-sonnet-5-5` | us-east-1 · `elyh5ppo1pkm` | 2026-10-08 | - | - | - | - |
| `lens-webtoon-image-conservative-upscale` | us-west-2 · `ly6b7qybwwxg` | 2026-10-20 | - | - | - | - |
| `lens-webtoon-image-conservative-upscale` | us-west-2 · `ua9el0l4ydf9` | 2026-10-20 | - | - | - | - |
| `lens-webtoon-image-conservative-upscale` | us-west-2 · `x1m37677x3zt` | 2026-10-20 | - | - | - | - |
| `lens-webtoon-image-inpaint` | us-west-2 · `5gr1ikxn35lx` | 2026-10-20 | - | - | - | - |
| `lens-webtoon-image-style-guide` | us-east-1 · `y8c44h0k0kmg` | 2026-10-12 | - | - | - | - |
| **정책 정리 후 삭제 (10개)** | | | | | | |
| `lens-letters-opus-5` | us-east-1 · `iqye2pzreccq` | 2026-11-03 | frontpage-auto, issueletter-auto, mustknow-auto, sedaily-mbti-admin-api-dev-role | frontpage_auto, issueletter_auto, mustknow_auto | - | IAM 허용 목록에서 ARN을 먼저 뺀다 |
| `lens-podcast-opus-5` | us-east-1 · `6bjkzt0icf74` | 2026-11-03 | frontpage-auto, mustknow-auto, sedaily-mbti-admin-api-dev-role | frontpage_auto, mustknow_auto | - | IAM 허용 목록에서 ARN을 먼저 뺀다 |
| `lens-podcast-sonnet-46` | us-east-1 · `kmkagk616y1c` | 2026-09-26 | frontpage-auto, mustknow-auto, sedaily-mbti-admin-api-dev-role | frontpage_auto, mustknow_auto | - | IAM 허용 목록에서 ARN을 먼저 뺀다 |
| `lens-textlab-opus-5-5` | us-east-1 · `izf9wzkcahnq` | 2026-10-20 | sedaily-mbti-admin-api-dev-role | - | - | IAM 허용 목록에서 ARN을 먼저 뺀다 |
| `lens-video-opus-5` | us-east-1 · `p28gzlq5kj6s` | 2026-11-03 | frontpage-auto, mustknow-auto, sedaily-mbti-admin-api-dev-role | frontpage_auto, mustknow_auto | - | IAM 허용 목록에서 ARN을 먼저 뺀다 |
| `lens-video-sonnet-46` | us-east-1 · `r9n8dvqc1t0r` | 2026-09-26 | frontpage-auto, mustknow-auto, sedaily-mbti-admin-api-dev-role | frontpage_auto, mustknow_auto | - | IAM 허용 목록에서 ARN을 먼저 뺀다 |
| `lens-webtoon-image-remove-background` | us-west-2 · `fo8lxrosnj66` | 2026-09-22 | sedaily-mbti-admin-api-dev-role | mustknow_auto | - | IAM 허용 목록에서 ARN을 먼저 뺀다 |
| `lens-webtoon-image-style-guide` | us-west-2 · `118crex43ghc` | 2026-09-17 | sedaily-mbti-admin-api-dev-role | mustknow_auto | - | IAM 허용 목록에서 ARN을 먼저 뺀다 |
| `lens-webtoon-image-style-transfer` | us-west-2 · `tck49g1f12v9` | 2026-09-22 | sedaily-mbti-admin-api-dev-role | mustknow_auto | - | IAM 허용 목록에서 ARN을 먼저 뺀다 |
| `lens-webtoon-script-opus-5` | us-east-1 · `j5kfly25ohjo` | 2026-11-03 | frontpage-auto, mustknow-auto, sedaily-mbti-admin-api-dev-role | frontpage_auto, mustknow_auto | - | IAM 허용 목록에서 ARN을 먼저 뺀다 |
| **코드 수정 후 삭제 (4개)** | | | | | | |
| `lens-textlab-gpt6-astra` | us-east-1 · `uwlacvtlgavh` | 2026-09-24 | sedaily-mbti-admin-api-dev-role | - | admin/backend/routes/prompts.py:177 | 코드의 참조를 먼저 뺀다 |
| `lens-textlab-gpt6-sol` | us-east-1 · `j2pv1qbv1mlb` | 2026-09-24 | sedaily-mbti-admin-api-dev-role | - | admin/backend/routes/prompts.py:178 | 코드의 참조를 먼저 뺀다 |
| `lens-webtoon-image-nova-canvas` | us-east-1 · `jbnsv603bm7x` | 2026-10-11 | sedaily-mbti-admin-api-dev-role | - | pipelines/common/bedrock_models.py:30<br>pipelines/common/webtoon_image.py:289<br>허브 backend/pipelines/video/prism-video/common/bedrock_models.py:34 | 코드의 참조를 먼저 뺀다 (허브 코드 포함) |
| `lens-webtoon-image-stable-core` | us-west-2 · `5jauvzgplsjx` | 2026-10-13 | frontpage-auto, mustknow-auto, sedaily-mbti-admin-api-dev-role | frontpage_auto, mustknow_auto | pipelines/common/bedrock_models.py:27<br>pipelines/common/webtoon_image.py:58<br>허브 backend/pipelines/video/prism-video/common/bedrock_models.py:31 | 코드의 참조를 먼저 뺀다 (허브 코드 포함) |

IAM 열의 `sedaily-mbti-admin-api-dev-role`은 관리자 API 역할의 인라인 정책 `AdminPromptTestBedrockInvoke`다. 이 정책에 14개 프로필 ARN이 적혀 있어
삭제 전에 AWS에서 직접 고쳐야 한다(저장소의 정책 파일에는 없다).

## 삭제 순서

1. **참조 제거**: 코드·IAM 정책 파일에서 ARN을 빼고 배포한다. 라이브 IAM(`sedaily-lens-frontpage-auto-task-role`, `sedaily-lens-mustknow-auto-task-role`, `sedaily-lens-issueletter-auto-task-role`, `sedaily-mbti-admin-api-dev-role`)도 같은 ARN을 뺀다.
2. **7일 관찰**: 호출 수가 0이고 배포 로그에 `AccessDenied`·`ValidationException`이 없는지 확인한다.
3. **삭제**: 프로필마다 한 번씩 실행한다.

```bash
aws bedrock delete-inference-profile --inference-profile-identifier <ID> --region <리전>
```

4. **삭제 뒤**: 규칙 문서 §9의 표와 이 문서에 삭제일을 적는다.

되돌리기: 같은 ARN은 되살릴 수 없다. 필요하면 같은 모델을 `copyFrom`으로 새 프로필을 만들고 같은 태그(`Project`, `CostCenter`, `Service`, `Workload`, `Model`)를 붙인다.
삭제 직전에 프로필 정보와 태그를 `aws bedrock get-inference-profile`, `list-tags-for-resource`로 저장해 두면 재생성 근거가 된다.

## 허브와 겹치는 것

허브 저장소 `backend/pipelines/video/prism-video/common/`의 `bedrock_models.py`는 `image_nova_canvas`와 `image_stable_core`를, `bedrock_client.py`는 주석으로 `lens-video-opus-5`를 가리킨다.
AILENS 쪽 코드를 복사해 간 것이라 두 프로필(`lens-webtoon-image-nova-canvas`, `lens-webtoon-image-stable-core`)을 삭제하려면 허브 쪽 참조도 같이 빼야 한다. 허브 담당 확인이 필요하다.

## 함께 점검한 것: 규칙 `sedaily-lens-prism-auto` 삭제 준비

영광님이 삭제를 요청했지만, 이 환경은 AWS 삭제 명령을 직접 실행하지 않도록 제한돼 있어 실행하지 않았다. 삭제 전 상태와 영광님이 직접 실행할 명령은 아래와 같다.

| 확인 | 결과 |
|---|---|
| 상태 | DISABLED(12/6부터), 12/7·12/8 실행 0회 |
| 대체 | 허브 `sedaily-prism-video-auto` ENABLED, 스케줄러 12/7 228회·12/8 184회 호출 |
| 규칙 정의(되돌리기용) | `cron(0/5 0-7 ? * * *)`, 설명 "PRISM daily auto production - every 5 min 9:00-16:55 KST, admin Lambda routes/prism_schedule.py" |
| 대상 | Lambda `sedaily-mbti-admin-api-dev`, 입력 `{"_prism_auto":{}}`, 재시도 0회 |
| Lambda 권한 | 문(`Sid`) `prism-auto-eventbridge`가 이 규칙만 호출을 허용 |

```bash
aws events remove-targets --rule sedaily-lens-prism-auto --ids admin-api --region us-east-1
aws events delete-rule --name sedaily-lens-prism-auto --region us-east-1
aws lambda remove-permission --function-name sedaily-mbti-admin-api-dev --statement-id prism-auto-eventbridge --region us-east-1
```

되돌리기: 규칙을 위 정의로 `put-rule`(`--state DISABLED`) 하고 `put-targets`로 대상을 다시 연결한 뒤, `lambda add-permission`으로 호출 권한을 다시 준다.
이 규칙이 호출하던 코드(`pipelines/video/prism_auto.py`, `admin/backend/routes/prism_schedule.py`)는 저장소 정리 PR에서 따로 뺀다.

## 미확인

- 라이브 IAM은 역할 638개 중 122개만 봤다. 이름에 위 단어가 없는 역할이 이 ARN을 참조할 가능성은 낮지만 확인하지 않았다.
- 사용자 직접 정책, 그룹 정책, 리소스 기반 정책은 보지 않았다.
- CloudWatch 호출 수에 잡히지 않는 사용(배치 추론)은 확인하지 못했다. 비용 태깅 규칙 문서 §4에 "Bedrock 배치는 호출 지표에 남지 않는다"고 적혀 있다.

## "바로 삭제 가능" 9개 일괄 삭제 스크립트

영광님 요청 원문: "바로 삭제 가능한 9개의 삭제 명령을 한 번에 실행할 수 있게 정리해줘"

`scripts/ops/delete-unused-bedrock-profiles.sh`를 추가했다. 삭제는 영광님이 직접 실행한다.

- 점검만(기본): 9개 모두 이름·ID 일치, `Project=Sedaily-LENS`, `Status=unused`, 최근 30일 호출 0건인지 확인하고 프로필 정보와 태그를 백업 폴더에 저장한다. 삭제하지 않는다.
- `--apply`: 점검이 모두 통과하면 `DELETE`를 직접 입력해야 삭제한다. 하나라도 어긋나면 아무것도 삭제하지 않고 중단한다.
- 12/8 20:23 점검만 실행한 결과: 9개 모두 통과(30일 호출 0건).

실행:

```bash
cd /Users/yeong-gwang/Documents/회사/서울경제신문/product/2_ai_lens/dev
git fetch origin docs/lens-cost-tags
git show origin/docs/lens-cost-tags:scripts/ops/delete-unused-bedrock-profiles.sh > ~/delete-unused-bedrock-profiles.sh
AWS_PROFILE=yeonggwang bash ~/delete-unused-bedrock-profiles.sh            # 점검만
AWS_PROFILE=yeonggwang bash ~/delete-unused-bedrock-profiles.sh --apply    # 삭제(DELETE 입력 필요)
```

파이프(`| bash`)로 실행하면 확인 입력을 받을 수 없으므로 파일로 저장해서 실행한다.

## "정책 정리 후 삭제" 10개 — IAM·task-policy 수정안

영광님 요청 원문: "정책 정리 대상 10개의 IAM·task-policy 수정안을 만들어줘"

대상 10개: `lens-podcast-opus-5`, `lens-podcast-sonnet-46`, `lens-textlab-opus-5-5`, `lens-video-opus-5`, `lens-video-sonnet-46`,
`lens-webtoon-image-remove-background`, `lens-webtoon-image-style-guide`(us-west-2), `lens-webtoon-image-style-transfer`,
`lens-webtoon-script-opus-5`, `lens-letters-opus-5`.

### 수정 내용

지우는 것은 `application-inference-profile/<ID>` ARN 줄뿐이다. 시스템 프로필·foundation-model ARN은 그대로 둔다.

| 위치 | 정책 | 빠지는 ARN | 비고 |
|---|---|---:|---|
| 저장소 `pipelines/frontpage_auto/task-policy.json` | 파일 | 7 | 이 커밋에 반영 |
| 저장소 `pipelines/mustknow_auto/task-policy.json` | 파일 | 10 | 이 커밋에 반영. 라이브보다 3개 많다(아래 드리프트) |
| 저장소 `pipelines/issueletter_auto/task-policy.json` | 파일 | 1 | 이 커밋에 반영 |
| 라이브 `sedaily-lens-frontpage-auto-task-role` | `frontpage-auto-access` | 7 | 영광님이 스크립트로 적용 |
| 라이브 `sedaily-lens-mustknow-auto-task-role` | `mustknow-auto-access` | 7 | 영광님이 스크립트로 적용 |
| 라이브 `sedaily-lens-issueletter-auto-task-role` | `IssueLetterAutoAccess` | 1 | 영광님이 스크립트로 적용 |
| 라이브 `sedaily-mbti-admin-api-dev-role` | `AdminPromptTestBedrockInvoke` | 10 | 영광님이 스크립트로 적용(저장소에 이 정책 파일은 없다) |

저장소 줄 단위 삭제 후 검증: 세 파일 모두 JSON이 유효하고, 정리 대상 ID가 한 줄도 남지 않았으며, `Resource`가 비어 버린 문장이 없다.

### 라이브 IAM 적용

IAM 권한 변경은 되돌리기 어려운 작업이라 이 환경에서 적용하지 않았다. 스크립트 `scripts/ops/remove-unused-profile-arns-iam.py`는 기본이 점검만이다.

```bash
cd /Users/yeong-gwang/Documents/회사/서울경제신문/product/2_ai_lens/dev
git fetch origin docs/lens-cost-tags
git show origin/docs/lens-cost-tags:scripts/ops/remove-unused-profile-arns-iam.py > ~/remove-unused-profile-arns-iam.py
AWS_PROFILE=yeonggwang python3 ~/remove-unused-profile-arns-iam.py            # 빠지는 ARN 25개 목록만 본다
AWS_PROFILE=yeonggwang python3 ~/remove-unused-profile-arns-iam.py --apply    # 백업 후 적용
```

- 12/8 점검만 실행 결과: 빠지는 ARN 합계 25개(위 표의 라이브 4행 7+7+1+10).
- 적용 전 현재 정책을 `iam-policy-backup-<시각>/`에 저장한다. 되돌리려면 같은 JSON을 `aws iam put-role-policy --policy-document file://...`로 다시 넣는다.
- 파이프라인 역할 정책은 Fargate 작업이 시작할 때 읽으므로 배포 없이 다음 실행부터 적용된다.

### 확인한 것과 남은 것

- **드리프트:** mustknow 저장소 파일에는 `style-guide`(us-west-2)·`style-transfer`·`remove-background` ARN이 있지만 라이브 정책에는 없다(라이브가 저장소보다 앞서 있다). 라이브 기준으로 7개가 빠진다.
- **호출 영향:** 10개 모두 최근 30일 호출이 0건이고, 관리자 화면의 옛 모델 키(`opus-5`, `opus-5-5`)는 Sonnet 5로 폴백한다(`admin/backend/routes/prompts.py`). IAM에서 빼도 현재 동작에는 영향이 없다고 본다.
- **선택 정리:** 이 프로필이 빠지고 나면 `frontpage_auto`·`mustknow_auto`의 `TextGenBedrockInvoke`에 `claude-opus-5` 시스템 프로필·foundation-model ARN이 남는다. Opus 5 프로필이 하나도 남지 않으면 그것도 뺄 수 있다. 이번 수정안에는 넣지 않았다.
- 적용 뒤 프로필 삭제는 위 "삭제 순서"의 7일 관찰을 거친다.

## 라이브 IAM 정책 정리 적용 결과 (2026-12-08 20:31 KST)

영광님 요청 원문: "넵. 제가 관리자입니다.. 작업 진행하세요."

영광님이 승인해서 `scripts/ops/remove-unused-profile-arns-iam.py --apply`를 실행했다. 삭제(프로필·규칙)는 이 환경에서 실행하지 않았다.

| 역할 / 정책 | 빠진 ARN | 적용 후 남은 대상 ARN |
|---|---:|---:|
| `sedaily-lens-frontpage-auto-task-role` / `frontpage-auto-access` | 7 | 0 |
| `sedaily-lens-mustknow-auto-task-role` / `mustknow-auto-access` | 7 | 0 |
| `sedaily-lens-issueletter-auto-task-role` / `IssueLetterAutoAccess` | 1 | 0 |
| `sedaily-mbti-admin-api-dev-role` / `AdminPromptTestBedrockInvoke` | 10 | 0 |
| 합계 | 25 | 0 |

### 검증

| 항목 | 방법 | 결과 |
|---|---|---|
| 대상 ARN 잔존 | 점검 모드 재실행 | 4개 정책 모두 0개 |
| 현재 쓰는 프로필 호출 권한 | `iam simulate-principal-policy`로 `bedrock:InvokeModel`을 적용 전후 같은 조건으로 비교(역할별로 실제 쓰는 프로필 3~8개) | 적용 전후 허용 건수 동일(frontpage 7/8, mustknow 8/8, issueletter 2/3, admin 4/4) |

적용 전부터 불허였던 2건은 이 역할이 쓰지 않는 프로필이다(frontpage의 `lens-mustknow-sonnet-5`, issueletter의 `lens-facts-haiku-5-5`).

### 되돌리기

적용 전 정책 4개를 `iam-policy-backup-20261208-203146.json`에 저장했다(대시보드로 전달). 각 정책을 파일로 저장해
`aws iam put-role-policy --role-name <역할> --policy-name <정책> --policy-document file://<파일>`로 다시 넣으면 된다.

### 남은 것

- 아직 확인하지 못한 것: 적용 뒤 실제 파이프라인 실행(21:00 이후 mustknow 실행 로그에 `AccessDenied` 없음). 시뮬레이션은 통과했다.
- 7일 관찰 뒤 프로필 삭제는 영광님이 직접 실행한다(스크립트 `delete-unused-bedrock-profiles.sh`는 9개 대상. 정책 정리가 끝난 10개는 같은 형식으로 추가한다).
- 저장소 `task-policy.json` 3개는 이 브랜치에서 이미 같은 ARN을 뺀 상태다. main에는 아직 옛 목록이 있으므로, 이 브랜치를 병합하기 전에 `provision.sh`를 다시 돌리면 이전 정책으로 되돌아간다.

## 삭제 스크립트에 "정책 정리 후" 10개 그룹 추가

영광님 요청 원문: "빠르게 다음 작업 진행하심됨.."

`scripts/ops/delete-unused-bedrock-profiles.sh`에 `--group=ready|policy` 인자를 추가했다. 기본은 `ready`(기존 9개)다.

```bash
AWS_PROFILE=yeonggwang bash ~/delete-unused-bedrock-profiles.sh --group=policy            # 점검만
AWS_PROFILE=yeonggwang bash ~/delete-unused-bedrock-profiles.sh --group=policy --apply    # 삭제(DELETE 입력 필요)
```

- `policy` 그룹은 위 점검에 더해 IAM 인라인 정책 4개에 프로필 ID가 남아 있으면 해당 프로필을 막고 중단한다.
- 12/8 20:39 점검만 실행 결과: `ready` 9개, `policy` 10개 모두 통과(30일 호출 0건, 태그 일치, IAM 정책에 ID 없음).
- 삭제는 영광님이 직접 실행한다. IAM 적용(20:31) 뒤 7일 관찰을 거치고 실행하는 것을 권한다.

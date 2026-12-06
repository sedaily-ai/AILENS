# 2026-12-06 서울경제 계열 인스타를 AI-contents로 이전 (안내와 삭제 준비)

작성: 영광님 요청으로 Kiro가 작성
관련: 브랜치 `docs/insta-seoul-economic-moving`(안내), `chore/remove-insta-seoul-economic`(삭제 초안), [AI-contents](https://github.com/sedaily-ai/AI-contents) `backend/pipelines/instagram/seoul-economic`

## 배경

AI LENS 저장소에는 LENS 인스타(`instagram_single`, `instagram_auto`)와 서울경제 계열 인스타(`instagram_seoul_economic`)가 함께 있다.
서울경제·코주부·어썸머니·경제용 채널은 국문 콘텐츠 AX에서 운영하는 것이라 LENS와 묶이면 안 된다는 것이 영광님의 방향이다.

> "코주부나 경제용, 서울경제 와 같은 것은 ax 콘텐츠 랩에서 진행하고 관리하는 것이라, 렌즈쪽에 같이 묶이면 안됩니다."
> "이 렌즈 레포에 있어야하는것은, 렌즈 인스타그램 관련한 것만 존재하면 되는 것입니다."

12/4 PR #1(AI-contents)로 인스타 3개를 AI-contents로 옮겼지만 이 저장소의 원본 폴더는 남아 있다.
확인한 사실(2026-12-06):

- LENS 2개 폴더는 이전 후 변경이 없다.
- `instagram_seoul_economic`에는 이전 기준점(`68d4d92e`, 12/4 11:03) 뒤에 커밋 3개가 더 들어갔다: `77864359`(#303), `3c3c7e69`(#304), `e5eebe1e`(#305). AI-contents에는 없다.
- 운영 Lambda `sedaily-instagram-seoul-economic`은 12/6 12:01 KST에 AI-contents 코드로 배포돼 있다. 배포된 코드를 내려받아 보니 #304의 광고 제거 로직(`_find_orig`, `body_start`)이 없다.

## 한 것

- `pipelines/instagram_seoul_economic/README.md` 맨 위에 "이전 중, 여기서 수정하지 않는다" 안내를 넣었다. (PR 1)
- 폴더 삭제 PR을 초안(Draft)으로 만들어 두었다. 병합하지 않는다. (PR 2, 아래 조건 충족 전까지 보류)
  - 삭제: `pipelines/instagram_seoul_economic/` 21개 파일
  - 수정: `config/resources.env`의 서울경제 계열 블록(17줄)을 이전 안내 2줄로, `pipelines/README.md`의 서울경제 행 삭제, `pipelines/_fonts/README.md`의 폴더 언급에서 서울경제 제외
  - 유지: `instagram_single`·`instagram_auto`, CI와 배포 워크플로의 `!pipelines/instagram_*` 제외 규칙(LENS 인스타가 남으므로), `docs/worklog/2026-11/`의 서울경제 인스타 기록(과거 사실)

## 결정

- 삭제를 이식보다 먼저 하지 않는다. #303~#305가 이 폴더에만 있어 이식 원본이 사라지고, 이 폴더를 계속 고치는 사람이 있으면 다시 어긋나기 때문이다. Git 이력에는 남지만 작업 위치가 갑자기 사라지는 것이 문제다.
- 이식은 AI-contents의 허브 작업과 같은 파일(`router.py`, `App.tsx`, `ManualForm.tsx` 등)을 건드릴 수 있어 그쪽 작업이 맡는다. 이 저장소에서는 이식하지 않는다.
- 삭제 PR 병합 시 `pipelines/README.md`와 `_fonts/README.md` 변경이 `deploy-pipeline.yml`의 `pipelines/**` 경로에 걸려 발행 파이프라인 자동 배포가 한 번 돈다(이미지 재빌드, 문서만 바뀌므로 동작 변화 없음). 알고 병합한다.

## 다음

삭제 PR(PR 2)은 아래가 모두 충족되면 Draft를 풀고 병합한다.

1. AI-contents에 #303~#305 이식이 병합됨
2. 운영 Lambda에 배포되고 `insta.sedaily.ai`에서 붙여넣기 동작을 브라우저로 확인함
3. 이 폴더를 고치던 사람(김현지 님)이 이전 사실을 알고 수정을 중단함
4. 영광님이 위 세 가지를 확인함

LENS 인스타 2개를 어느 저장소에서 배포할지는 이식이 끝난 뒤 따로 정한다. 지금 운영 배포 경로는 AI-contents 버튼 워크플로다.

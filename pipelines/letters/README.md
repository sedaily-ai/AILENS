# pipelines/letters — 레터 텍스트 생성

기사 텍스트 1건 → 레터 텍스트 1편. 4포맷 중 가장 단순한 파이프라인 —
GPT-4o 호출 한 번으로 끝난다.

## 셋업

```bash
cd pipelines/letters
pip install -r requirements.txt
```

DDB(`sedaily-mbti-admin-prompts-dev`, us-east-1)에서 admin이 저장한
letters 프롬프트를 읽어오려면 AWS 자격 증명이 필요하다 — 로컬에서는
`AWS_PROFILE=yeonggwang`. 자격 증명이 없거나 DDB 접근이 실패하면
`../../service/backend/prompts/letters/published.md` 파일시스템 폴백으로
계속 동작한다(`pipelines/common/ddb_prompt.py` 참고).

OpenAI 키는 AWS Secrets Manager `sedaily-mbti/openai-api-key`에서 자동으로
가져온다(마스터DB 뉴스웹툰 파이프라인과 같은 시크릿) — 별도 발급 불필요.

## 사용법

```bash
AWS_PROFILE=yeonggwang python3 pipeline.py <출력폴더명> <기사원문.txt>
```

또는 코드에서:

```python
from pipeline import run_article
run_article("빵지순례", "article.txt", output_root=Path("output"))
```

## 출력

```
output/<이름>/레터.md   # GPT 원본 그대로(코드블록 포함) — 실제 CMS 반영 시
                        #  paragraphs로 파싱하는 건 별도 스크립트 몫
```

S3 업로드나 CMS(`sedaily-mbti-cms-posts-dev`) 반영은 이 파이프라인 범위
밖이다 — "생성"까지만(pipelines/webtoon과 같은 원칙).

## 배경

`docs/evaluation/4format-samples/2026-08-11-빵지순례/라운드기록.md`,
`docs/worklog/2026-08/2026-08-20-homepage-refresh-seo-category-pipeline-reorg.md`
참고 — 2026-08-20 이전엔 레터가 매번 스크래치패드 1회성 스크립트로 만들어져
webtoon/video와 비대칭이었다.

## 레터 시각화와 검수 (2026-12-22)

1면과 필수 뉴스 발행 경로가 같은 레터 생성 요청에서 선택적으로 그림 후보를 받는다.
운영 CMS 프롬프트와 로컬 사본 양쪽에 `common/letter_visuals.py`의 출력 규칙을 붙인다.
`LENS_VISUALS:` 뒤의 JSON은 독자용 레터 파일과 팩트 검수 전에 분리한다.
그림 때문에 재추론하지 않는다. 본문 검수에 따른 기존 재시도는 유지한다.

- `body_inline.lenses[레터].visuals`에 `{kind, anchor, items}`를 최대 두 개 저장한다.
  `anchor`는 본문 문단 전체, `items`는 원문과 같은 문단에서 순서대로 일치한 구절이다.
  한 소제목당 하나만 표시한다. 비교가 탈락하면 그 안의 단일 지표만 양쪽에서 재검증할 수 있다.
- `metric`은 수치 한 건, `bars`는 0~100% 비율 2~4건, `timeline`은 연월 오름차순 2~4건,
  `compare`는 두 사실, `steps`는 절차 2~4건이다. 외부 HTML·이미지·실행 코드는 받지 않는다.
- 일반 그림이 없을 때 같은 지표의 연속 3~4일 금액을 원문 한 단락과 날짜별로 대조한다.
  순서가 달라도 날짜와 금액이 모두 일치하면 `timeline`에 `subject`를 추가한다.
  그림을 만들 수 없으면 원문과 본문에 공통으로 있는 구절 하나를 `inline_focus`의
  `{anchor, text}`로 저장할 수 있다. 두 방식 모두 생략 가능하다.
  발행 로그의 `후보`는 제안 수, `표시`는 그림 유형 또는 `inline`, `none`이다.
- 상세 응답에만 포함한다. 문단 정정·삭제, 형식 오류, 검증 실패 시 기존 본문을 유지한다.
  12월 22일 수동 특집은 편집한 그래픽을 우선한다. 기존 글은 재생성하지 않는다.
- CMS 상세 응답과 웹을 먼저 적용한 뒤 파이프라인을 적용하면 신규 발행부터 보인다.
  비활성화하려면 발행 경로에서 `visual_fields` 결과를 빈 객체로 두고, 기존 글까지 숨기려면
  웹의 `visualFor` 호출과 `inline_focus` 표시를 함께 끈다. DB 구조 변경은 없다.

검수는 입력에 있는 일부 반박 표현, 한정어, 보도일·행사일, 수치 등치 오류를 탐지한다.
자동 검색이나 문맥 전체의 사실 검증을 수행하지 않는다. 원문에 새 정보가 생기면 별도 확인이 필요하다.
형식·문체 오류는 기존대로 재시도 후 로그를 남길 수 있고, 중대한 사실 오류는 재시도 후에도 남으면 보류한다.

## 원문별 편집 기준

- 입력은 원문 제목·부제·본문이다. 보도일은 사건 날짜로 쓰지 않으며 공용 팩트시트는 편집 방향을 정하는 근거에서 제외한다.
- 보도 반박, 조사 의뢰, 일정 변경, 적용 조건, 수치 비교 순으로 원문 단서를 찾아 편집 방향 하나만 기존 요청에 전달한다. 방향은 글의 순서에 대한 제안이며 사실 근거나 독자용 소제목으로 쓰지 않는다. 해당 단서가 없으면 원문에서 확인되는 구체적 장면을 우선한다.
- 리드와 요약에서 명시적인 보도 반박을 빠뜨리면 재작성 후에도 남는 경우 보류한다. 조사 의뢰 주체 누락과 반복 결말은 기존 문체 재작성 범위 안에서 수정하고 마지막 시도에서는 검토 기록만 남긴다. 외부 검색이나 추가 기획 호출은 없다.

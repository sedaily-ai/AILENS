# LENS 사용자 신호 → 니즈 파악 설계

작성일 2026-12-17. 기준: 설계서(PR #325) 3-2·3-4·3-5·3-7(기억과 시그널 매칭), `lens-챗봇-에이전트-경로-v1-설계.md` 12장(행동하는 에이전트), `service/lens-cms-api` 현재 코드.
상태: 설계 단계, 코드 변경 없음. 확인하지 못한 항목은 "미확인"으로 적는다.

## 1. 정의: 신호, 관심, 니즈, 제안

| 층 | 뜻 | 변하는 속도 | 예 |
|---|---|---|---|
| 신호 | 관찰한 사실 한 건 | 즉시 | "12/15 환율 기사 10초 이상 열람", "환율 질문", "근거 담기" |
| 관심 | 주제별 점수(시간 감쇠) | 주 단위 | 환율 0.8, 반도체 0.5 |
| 니즈 | 지금 해결하고 싶은 일(과제 단위, 대개 기한·행동이 있음) | 일 단위 | "이번 주말 전시 예매", "환전 타이밍 보기" |
| 제안 | 니즈를 사용자에게 보여 주고 승인을 받는 한 장의 카드 | 요청마다 | "마감 전날 알려드릴까요?" |

핵심 원칙: 신호로 짐작하고, 사용자가 승인해야 니즈가 된다. 에이전트는 승인된 니즈에 대해서만 일한다(돈·외부 변경은 12장의 행동 카드 승인을 다시 거친다).

## 2. 신호 인벤토리

현재 있는 것(코드로 확인)

| 신호 | 식별 | 저장 | 비고 |
|---|---|---|---|
| 콘텐츠 열람(10초 이상) | 계정 | `user_content_views`(`content_key`, `last_seen_at`), `user_readings` | 추천이 90일 창으로 이미 사용(`recommendation_repo.inputs`) |
| 분야 설정 | 계정 | `user_lens_preferences` | |
| 에디터 팔로우 | 계정 | `account_connections_repo.followed` | |
| 기사·레터 북마크, 저장 문장 | 계정 | `user_archives` 외 | 저장 문장 수가 추천 입력에 포함 |
| 레터 구독 희망 시간·동의 | 계정 | 알림 설정 테이블 | 세부 미확인 |
| 홈 투표(시간대, 형태) | 기기 해시(`onboarding_repo.chooser_hash`) | 집계 | 계정과 연결 안 됨. 브라우저 `localStorage`에도 저장 |

없는 것(새로 필요)

| 신호 | 필요한 이유 |
|---|---|
| 대화 질문 주제, 담은 근거, 반복 질문 | 가장 강한 니즈 신호. 지금은 요청에 실려 오고 서버에 저장하지 않음 |
| 제안에 대한 반응(수락, 거절, 무시, 그만 보기) | 학습의 정답 신호 |
| 대화 속 날짜·마감·행동 표현("예매", "신청", "환전") | 행동형 니즈 |

저장된 형식 선호 계산은 2026-10-19 기능 정리 때 의도적으로 제거됐다(`recommendation_repo`의 `format_preference: None`). 되살릴 때는 사용자에게 보이는 방식으로만 한다.

## 3. 점수와 니즈 후보

### 3-1. 관심 점수 (주제별, 규칙)

`score(topic) = Σ weight(kind) × 0.5^(경과일 / 14)`. 주제 키는 기존 분야 슬러그(`CATEGORY_SQL`)를 그대로 써서 추천 입력과 비교 가능하게 한다.

| 신호 | 가중치(안) |
|---|---|
| 열람 10초 | 1 |
| 저장·북마크 | 2 |
| 대화 질문, 근거 담기 | 3 |
| 같은 주제 두 번째 이후 질문 | +1 |
| 에디터 팔로우 | 4(분야 매핑) |

상한(주제당 하루 합 10)을 두어 한 번에 몰아 읽는 것이 전체를 왜곡하지 않게 한다. 가중치와 반감기는 임시값이고 측정으로 조정한다.

### 3-2. 니즈 후보 생성 (v1은 규칙)

| 규칙 | 조건 | 니즈 종류 | 신뢰도 |
|---|---|---|---|
| R1 주제 이어 보기 | 7일 안에 같은 주제 점수 합 ≥ 6 | `follow_topic`(이 주제 새 소식 알림·요약) | min(0.9, 점수/10) |
| R2 일정·마감 | 대화에 날짜·마감 표현이 있고 절대 날짜로 바꿀 수 있음 | `watch_deadline`(마감 전 알림) | 0.7 |
| R3 행동 의도 | "예매, 신청, 환전, 가입" 같은 사전 단어 + 사용자의 요청형 표현 | `act_*`(행동 후보) | 0.5(사용자가 직접 요청한 경우만 제안) |

v2: 대화가 끝난 뒤 비동기로 한 번 모델을 불러 `{need_type, topic, deadline, evidence_signals[], confidence}` JSON을 뽑는다(설계서 3-4의 단일 패스 추출기와 같은 계약). 규칙이 놓친 니즈를 보완하되, 규칙 결과와 합쳐 같은 제안 정책을 통과시킨다.

### 3-3. 니즈 생애주기

`candidate → proposed → accepted → active → done`, 그리고 `dismissed`(거절), `expired`(기한 지남).

## 4. 제안 정책 (피로와 신뢰)

- 신뢰도 ≥ 0.7인 후보만 제안한다. 하루 1개, 주 3개 이하.
- 거절하면 같은 `종류+주제`를 30일 동안 제안하지 않는다. "그만 보기"는 그 종류를 계속 끈다. 무시(7일 응답 없음)는 신뢰도를 낮춘다.
- 야간(22시~07시)에는 제안하지 않는다.
- 위치: 홈 상단 카드 1개, 대화를 열 때 첫 줄 한 줄. 모든 카드에 "왜 이걸 제안했나"(근거 신호 2~3개)와 [수락][괜찮아요][그만 보기]를 둔다.
- 수락해도 행동은 승인 단계를 따로 거친다. 알림 설정 같은 내부 행동은 가벼운 확인, 외부 사이트 행동은 행동 카드 승인(12장).

## 5. 저장소 (PostgreSQL, 새 테이블 3개)

`user_id`는 기존 테이블처럼 `varchar(64)`로 `users(id)`를 참조한다. v1은 `pgvector`가 필요 없다.

```sql
-- 새로 수집하는 신호만 담는다. 열람·북마크는 기존 테이블을 읽어 합산한다.
CREATE TABLE user_signals (
  id          bigserial PRIMARY KEY,
  user_id     varchar(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        text NOT NULL,          -- chat_question | evidence_saved | need_response | ...
  topic_key   text,
  strength    real NOT NULL DEFAULT 1,
  payload     jsonb NOT NULL DEFAULT '{}',   -- 질문 원문은 저장하지 않고 주제·날짜 표현만(5-2 참고)
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON user_signals (user_id, occurred_at DESC);

CREATE TABLE user_interest_scores (
  user_id    varchar(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  topic_key  text NOT NULL,
  score      real NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, topic_key)
);

CREATE TABLE user_needs (
  id             uuid PRIMARY KEY,
  user_id        varchar(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind           text NOT NULL,       -- follow_topic | watch_deadline | act_*
  topic_key      text,
  summary        text NOT NULL,       -- 카드에 보일 한 줄
  confidence     real NOT NULL,
  status         text NOT NULL,       -- candidate|proposed|accepted|active|done|dismissed|expired
  evidence       jsonb NOT NULL,      -- 근거 신호 요약 2~3개(카드의 "왜")
  deadline       date,
  cooldown_until timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON user_needs (user_id, status);
```

- 앱 DB 역할에는 스키마 `CREATE` 권한이 없어서(코드 주석: `chat_threads_repo.py` 머리말), 테이블은 1회성 마이그레이션 스크립트로 만든다. 기존 방식은 `scripts/account_schema.py`와 `deploy.sh`의 사전 점검이다.
- 점수는 요청 때마다 계산하지 않고, 신호가 들어올 때와 하루 한 번 배치로 갱신한다.

## 6. 에이전트와 연결

- 도구 `get_user_taste()`가 읽는 값: 관심 상위 3개(주제, 점수), 선호 형식과 시간대(홈 투표와 계정에서 사용자가 동의해 가져온 값), 활성 니즈 목록. 토큰 약 150개 이하.
- 에이전트 경로 v1(기사 근거 수집)에서는 이 값으로 검색 각도와 주제 순서를 정한다.
- 승인된 니즈(`active`)는 에이전트의 작업 의뢰가 된다. 예: `watch_deadline`은 마감 전날 알림(내부 행동), `follow_topic`은 새 기사 요약 알림(내부 행동). 외부 사이트 행동은 12장 단계가 열린 뒤에 붙인다.

## 7. 개인정보와 사용자 통제

- 동의: 대화 신호를 저장하기 전에 무엇을 저장하고 어디에 쓰는지 한 화면으로 알리고 동의를 받는다(기본 꺼짐, 켜는 방식). 동의 없이도 대화는 쓸 수 있다.
- 최소 저장: 질문 원문 대신 주제 키, 날짜 표현, 신호 종류만 저장한다. 모델에게는 원문을 보내지만 서버에 보관하지 않는다.
- 금지 신호: 건강, 종교, 정치 성향, 성적 지향, 계좌·카드 정보는 신호로 쓰지 않는다(키워드 사전 + 추출기 지시로 걸러 저장 전에 버린다).
- 보관: 신호 90일(기존 열람 창과 같음), 끝난 니즈는 30일 뒤 삭제(가정, 확정 필요).
- "내가 알고 있는 것" 화면: 관심 상위, 니즈 목록, 각 항목 수정·삭제, 전체 삭제. 전체 삭제는 기존 `activity_repo.clear_history`의 확인 방식을 따라 새 테이블도 지운다.
- 기기 투표는 자동으로 계정에 합치지 않는다. 로그인한 뒤 "이 기기에서 고른 시간대·형태를 내 취향으로 가져올까요"를 물어 동의하면 합친다.
- 개인정보 처리방침 개정과 사내 개인정보 담당 확인이 필요하다(미확인).

## 8. 평가

| 지표 | 정의 | 방향 |
|---|---|---|
| 수락률 | accepted ÷ proposed | 높을수록 좋음. 제안 종류별로 본다 |
| 거절·그만 보기 비율 | dismissed(+그만 보기) ÷ proposed | 낮게 |
| 피로 | 주당 제안 수, 알림 해제율 | 상한 안 |
| 안전 | 금지 신호 저장 건수 | 0 |
| 정확도(오프라인) | 사용자 20명 스냅샷에서 제안이 맞는지 사람이 라벨 | 규칙 v1 기준선 대비 개선 |

시작은 규칙 R1·R2로 하고, 수락률이 낮은 규칙은 끄거나 문턱을 올린다. 모델 추출(v2)은 규칙 기준선을 넘을 때만 켠다.

## 9. 단계

| 단계 | 내용 | 새 수집 | 새 저장 |
|---|---|---|---|
| N0 | 기존 데이터로 `GET .../me/interests`(분야 상위, 팔로우, 투표 형태·시간대) + "내가 알고 있는 것" 화면 초안 + `get_user_taste` 초판 | 없음 | 없음 |
| N1 | 대화 신호 저장(동의), 관심 점수, 규칙 R1·R2, 제안 카드(홈·대화), 수락·거절 기록 | 대화, 제안 반응 | 테이블 3개 |
| N2 | 모델 니즈 추출(v2), 거절·무시 학습, 쿨다운 정교화 | 없음 | 없음 |
| N3 | 에이전트 연결: `get_user_taste`, 승인된 니즈를 작업 의뢰로 | 없음 | 없음 |
| N4 | 선제 알림(설계서 3-5 시그널 매칭), 외부 행동(12장 T3·T4) | 신호 이벤트 | 설계서 DDL |

N0만으로도 "에이전트가 나를 안다"는 느낌을 새 수집 없이 보여 줄 수 있다.

## 10. 결정 필요

| 항목 | 권고 |
|---|---|
| 대화 신호 저장 동의 방식 | 기본 꺼짐, 대화 화면에서 한 번 묻고 설정에서 변경 |
| 신호·니즈 보관 기간 | 신호 90일, 끝난 니즈 30일(임시) |
| 기기 투표를 계정에 합칠지 | 로그인 후 사용자 동의로만 |
| 첫 니즈 종류 | 주제 이어 보기(R1), 마감 알림(R2) 두 가지로 시작 |
| 개인정보 처리방침·담당 확인 | N1 전에 사내 확인 |
| 마이그레이션 실행 주체 | DB 권한이 있는 사람이 `scripts/`의 1회성 스크립트로 실행 |

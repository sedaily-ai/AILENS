# AI LENS 차세대 아키텍처 & 서비스 설계서 (Living Doc)

- **현재 버전**: `v1.3` (2026-12-16)
- **목적**: AI LENS 새 판 구축을 위한 백엔드·대화 경험 설계의 단일 기준 문서(Single Source of Truth)

## 변경 이력 (Changelog)

| 버전 | 날짜 | 핵심 업데이트 내용 |
|---|---|---|
| `v1.3` | 2026-12-16 | 7절 추가: Phase 1~4 단계별 구현 로드맵 및 골든셋 연계 완료 기준(Claude Code 착수용) |
| `v1.2` | 2026-12-16 | 3-7절 추가: 계층형 기억 블록 구조(L1 코어·주제 대/중분류 블록·날짜별 일화 블록·원문 포인터 4단 조립) |
| `v1.1` | 2026-12-16 | 3-6절 추가: 외부 로그인·결제·실행 아키텍처(KMS Vault 분리, API/격리 Playwright 워커, 2FA 일시정지·재개, 승인·멱등성 게이트) |
| `v1.0` | 2026-12-16 | 5-6절 추가: 대화 경험 마지막 한 끗(선제 기억·내 지갑 숫자 환산·뉴스→행동 닫기) 및 `Action Handoff` 2단계 실행 구조 |
| `v0.9` | 2026-12-16 | 5-5절 추가: LENS 대화 경험 평가용 골든 질문 20문항(5개 영역×4문항) 및 5대 합격 게이트 정의 |
| `v0.8` | 2026-12-16 | 5-4절 추가: 심화 질문 시나리오 5종(모호·비교인과·반박·투자자문 경계선·감정질문) 및 백단·답변 대응 규칙 |
| `v0.7` | 2026-12-16 | 5-3절 추가: 노바(`nova/prompts/kr`, `mystyle-agents`)·프리즘(`prism-kr-auto/prompts`)·인스타(`test_prompt_rules.py`) 실전 프롬프트 자산 매핑 |
| `v0.6` | 2026-12-16 | 5-2절 문체 기준 정교화: 언론사 품격 유지(비격식 슬랭 배제)·초심자 눈높이·주장별 수치 근거 필수(미확인 수치는 지어내지 않음) |
| `v0.5` | 2026-12-16 | 5-2절 고도화: 서울경제 기사 기반 대화 3원칙(풀어쓰기 스토리텔링 · 기사 팩트 고정 · 기사 간 연결점 맥락화) 추가 |
| `v0.4` | 2026-12-16 | 3-5절 추가: 시그널 매칭 & 선제 발화 엔진 4단계(1회 태깅, SQL·pgvector 역매칭, 쿨다운·티어 게이트, 원탭 대화 진입) |
| `v0.3` | 2026-12-16 | 3-4절 추가: 비동기 메모리 추출·모순 덮어쓰기(Write Path) 상세, Noise Gate·절대 날짜·관심사 감쇠 규칙 |
| `v0.2` | 2026-12-16 | 3-3절 추가: 실시간 응답 파이프라인(Read Path) 6단계, 병렬 조회·지연시간 목표·고정 토큰 예산·출력 가드레일 상세 |
| `v0.1` | 2026-12-16 | 초판 통합: 비전, 사내 자산 매핑, 2만 명+ `pgvector` DDL, 4대 데이터·시그널 상품, 5대 대화 시나리오·UX 5원칙 |

---

## 1. 비전 및 전략

- **핵심 방향**: 기존 LENS 단건·데스크 구조와 분리해 **'캐릭터 대화 · 3층 `pgvector` 메모리 · 듀오링고형 스트릭 · 뉴스 연결 UGC/커뮤니티'** 중심으로 새 판 설계
- **단계적 확장 전제**: 뉴스·자본시장(LENS)에서 먼저 트래픽·리텐션을 검증하고, 도메인 데이터만 교체해 다른 도메인으로도 확장 가능한 공용 엔진 구조를 지향

## 2. 사내 기술 자산 재사용 및 원칙

- **단일 에이전트 우선 (`AI-atlas/docs/sa-eval` 실측 근거)**:
  - 동일 20문항 60회 비교 결과: 단일(`A0`, Sonnet) `19/20` vs 멀티(`B-SA`, Router→Strands→Reviewer) `18/20` (멀티는 비용 +10%, 지연 +2~4초 증가)
  - 결론: 초기엔 멀티 에이전트 분리 대신 **단일 에이전트 + 굵직한 복합 도구 4~6개 + 별칭·검색 계층 정교화**로 시작
- **사내 모듈 매핑**:
  - `AI-atlas`: `group-timeline`(타임라인 자동 생성), `knowledge-cards`·`social-card`(카드·공유 이미지), `auth`(Cognito), `billing`(토스페이먼츠), `asOf`·골든 20문항 평가
  - `AI-NOVA`: `GET/PUT /user/favorites`(서버 영속화), `Fact Gate`·`Certainty Gate`(`factuality ≥ 95` 미달 시 재작성 금지·즉시 중단)
  - `AI-saju`: `LifeMemory` + `reflection` 회고 루프, 결정론적 수치 데이터와 캐릭터 해석(`Advisor Handoff`) 분리
  - `AI-GLOBE-ensedaily`: Titan 1024차원 `pgvector` 참고 + **4가지 필수 보완**(`RDS Proxy` 커넥션 풀, `유사도+최신성` 가중 정렬, 요약 청크 저장, 키워드+벡터 하이브리드)
- **오픈소스 참고 레포**: `mem0ai/mem0`(`pgvector`·충돌 덮어쓰기), `langchain-ai/langmem`(3층 메모리), `letta-ai/letta`(FastAPI+`pgvector` 풀스택, `archive` 브랜치), `getzep/graphiti`(향후 Neptune 확장 시)

## 3. 2만 명+ 규모 백엔드 · 메모리 데이터 구조 (`PostgreSQL + pgvector`)

### 3-1. 핵심 아키텍처 원칙
- **읽기/쓰기 분리**: 채팅 응답은 읽기(프로필 + 최근 일화 3건 + 유사 일화 2~3건)만 타고 1초 내 스트리밍. 일화 요약·임베딩·가중치 갱신은 **SQS/비동기 워커**로 분리
- **임베딩 비용 90% 절감**: 메시지별 임베딩 금지 → `last_summarized_msg_id` 커서 기준 **일화 요약 1건당 1회**만 임베딩
- **그래프·관계망**: 개인 기억은 `pgvector`로 가볍게 처리, 뉴스·UGC 연결망은 초기 PostgreSQL 내 `nodes` + `edges` 테이블 2개로 경량 구현(추후 수백만 연결 시 Neptune 이관)
- **ML 판단**: 0~2만 명 단계는 별도 ML 학습 없이 `LLM + pgvector + 하이브리드 랭킹 수식(벡터+BM25+시간감쇠)`으로 운영, 클릭·완독 로그만 적재

### 3-2. DDL 초안

```sql
CREATE EXTENSION IF NOT EXISTS vector;

-- 1) 고정 취향·관심사 프로필
CREATE TABLE user_memory_profile (
  user_id             TEXT PRIMARY KEY,
  preferred_character TEXT NOT NULL DEFAULT 'capital',
  preferred_format    TEXT NOT NULL DEFAULT 'read',
  delivery_hour       SMALLINT,
  tone_preference     TEXT,
  interests           JSONB NOT NULL DEFAULT '[]',
  streak_count        INTEGER NOT NULL DEFAULT 0,
  last_active_date    DATE,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_profile_interests_gin ON user_memory_profile USING GIN (interests);

-- 2) 단기 대화 로그
CREATE TABLE conversations (
  conv_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                 TEXT NOT NULL,
  character_id            TEXT NOT NULL,
  last_summarized_msg_id  BIGINT NOT NULL DEFAULT 0,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_conv_user_updated ON conversations (user_id, updated_at DESC);

CREATE TABLE messages (
  msg_id       BIGSERIAL PRIMARY KEY,
  conv_id      UUID NOT NULL REFERENCES conversations(conv_id) ON DELETE CASCADE,
  user_id      TEXT NOT NULL,
  role         TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content      TEXT NOT NULL,
  cited_refs   JSONB NOT NULL DEFAULT '[]',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_msg_conv_id ON messages (conv_id, msg_id);

-- 3) 일화 기억 (user_id 해시 16파티션)
CREATE TABLE episodic_memories (
  episode_id     BIGSERIAL,
  user_id        TEXT NOT NULL,
  conv_id        UUID NOT NULL,
  summary        TEXT NOT NULL,
  entities       TEXT[] NOT NULL DEFAULT '{}',
  open_questions TEXT[] NOT NULL DEFAULT '{}',
  embedding      vector(1024),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, episode_id)
) PARTITION BY HASH (user_id);
CREATE INDEX idx_ep_user_created ON episodic_memories (user_id, created_at DESC);
CREATE INDEX idx_ep_entities_gin ON episodic_memories USING GIN (entities);
CREATE INDEX idx_ep_embedding_hnsw ON episodic_memories USING hnsw (embedding vector_cosine_ops);

-- 4) 뉴스/장소 연결 UGC + 커뮤니티
CREATE TABLE ugc_connections (
  ugc_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_user_id   TEXT NOT NULL,
  source_conv_id   UUID,
  linked_items     JSONB NOT NULL,
  user_note        TEXT NOT NULL,
  fact_gate_passed BOOLEAN NOT NULL DEFAULT false,
  visibility       TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'public')),
  like_count       INTEGER NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_ugc_public_feed ON ugc_connections (visibility, created_at DESC) WHERE visibility = 'public';
```

### 3-3. 실시간 응답 파이프라인 (Read Path · `v0.2` 추가)

- **성능 목표**: 첫 토큰 출력(TTFT) **≤ 1.8초**, 전체 응답 완료 **≤ 4.0초**, 1턴 입력 컨텍스트 상한 **2,800 토큰**

1. **Step 0 · 인증 & 가드 (`< 50ms`)**
   - Cognito `user_id` 검증 → Redis/DB 기반 일일 호출 상한 체크 → `conv_id` 로드
2. **Step 1 · 1차 병렬 조회 & 경량 의도 파싱 (`150~250ms`, `asyncio.gather`)**
   - 동시에 3가지 실행:
     - (A) `user_memory_profile` PK 조회 + 최근 `episodic_memories` 3건 + 최근 `messages` 10턴
     - (B) 경량 모델(Haiku / Nova Micro) + 별칭 사전으로 `intent`(6종), `entities`(정규화), `needs_web_search`, `safety_block`(투자자문/인젝션) 추출
     - (C) 1024차원 쿼리 임베딩 생성 (단, 추임새·단순 인사면 스킵)
3. **Step 2 · 2차 선택적 병렬 인출 (`200~400ms`)**
   - `intent`에 맞춰 필요한 소스만 병렬 호출:
     - `episodic_memories` 유사 과거 기억 Top-3 (`user_id` 파티션 내 `0.6*유사도 + 0.4*최신성`)
     - 서울경제 하이브리드 검색 (`FTS + pgvector`, `0.65*유사도 + 0.35*최신성`, `min_similarity >= 0.35`) + 연결된 웹툰·팟캐스트 메타
     - 아틀라스 공유 데이터 / 정제 공공데이터 (`fact_query`, `life_impact` 시)
     - 실시간 웹서치 (`needs_web_search = true` 시)
4. **Step 3 · 고정 토큰 예산 컨텍스트 조립 (`~10ms`)**
   - `시스템·캐릭터·가드(450)` + `L1프로필·일화·열린질문(450)` + `최근 대화(600)` + `검색 근거 evidence + asOf(1,300)` = **최대 2,800 토큰**으로 절단(아틀라스 17만 토큰 폭발 원천 차단)
5. **Step 4 · 스트리밍 생성 + 출력 가드레일 (`1.2~2.5초`)**
   - 스트리밍 구조: `[리액션 텍스트]` + `[포맷 카드 JSON]` + `[다음 행동 칩 2개]`
   - 완료 직전 결정론적 가드: 출력 속 숫자·날짜·퍼센트를 `evidence`와 정규식 대조, 불일치 시 보정 후 `cited_refs` + `asOf` 첨부
6. **Step 5 · 비동기 쓰기 큐 발행 (`< 10ms`, 사용자 대기 0)**
   - `messages` 저장 직후 `미요약 5턴 누적` 또는 `세션 유휴 3분` 조건이면 SQS `memory_extract_job` 발행

### 3-4. 비동기 메모리 추출 · 모순 덮어쓰기 (Write Path · `v0.3` 추가)

1. **트리거 & 중복 방지**:
   - 실행 조건: `msg_id > last_summarized_msg_id` 구간이 **5턴(10메시지) 누적**되거나, 마지막 메시지 후 **3분 유휴(SQS Delay)** 도달 시
   - 멱등성: 워커가 DB 트랜잭션으로 `last_summarized_msg_id` 커서를 먼저 잠그고 갱신해 동일 구간 중복 추출 차단
2. **잡담 필터 (`Noise Gate`)**:
   - 단순 인사·추임새(`"ㅇㅇ"`, `"고마워"`) 등 정보 가치가 없는 구간은 요약·임베딩 생성을 `SKIP`하여 2만 명 DB 오염 및 비용 낭비 방지
3. **단일 패스 추출기 JSON 계약 (경량 LLM)**:
   - 입력: `[기존 L1 프로필] + [기존 open_questions] + [미요약 대화] + [기준 날짜 YYYY-MM-DD]`
   - 출력 필드:
     - `episode_summary`: 2~3줄 압축 요약 (**상대 날짜 금지** — `"내일"`·`"다음 주"`는 반드시 절대 날짜로 변환 저장)
     - `entities`: 정규화된 키워드 배열
     - `profile_updates`: `[{ action: "UPSERT" | "REMOVE", field, value, weight }]`
     - `open_questions_add` / `open_questions_resolved`: 새 미해결 질문 추가 및 이번 대화로 해결된 기존 질문 ID 제거
     - `graph_edges`: 대화 중 연결된 `(item_A, item_B, relation)` 관계 추출
4. **모순 덮어쓰기 (Conflict Resolution) & 시간 감쇠**:
   - 기존 취향과 충돌하는 발화(예: *"원전주 다 팔고 이제 반도체만 볼래"*) 감지 시 `REMOVE` 또는 가중치 `0.1`로 하향하고 새 관심사를 `0.9`로 `UPSERT`
   - 주간 배치로 30일 이상 미언급 관심사 가중치를 `× 0.85` 감쇠해 **현재 관심사(Top of Mind)**가 항상 상단에 유지되도록 유지
5. **임베딩 적재**:
   - `Noise Gate`를 통과한 `episode_summary` 1건당 Titan 1024차원 임베딩 1회만 생성해 `episodic_memories`에 적재

### 3-5. 시그널 매칭 & 선제 발화 엔진 (`v0.4` 추가)

1. **Stage 1 · 시그널 수집 & 1회 태깅 (이벤트당 LLM 1회)**:
   - 원천 감시: 서울경제 속보·특종 피드, DART 공시·ECOS 지표, 아틀라스 법안·지배구조 변동, 실시간 크롤링
   - 새 이벤트 유입 시 **딱 1회만** `signal_score (0~100)`, 정규화 `entities`, `1024차원 임베딩`, `1줄 임팩트` 산출 (`signal_score < 70`은 일반 뉴스로 분류해 선제 푸시 제외)
2. **Stage 2 · 2만 명 고속 역매칭 (LLM 0회, SQL + `pgvector` `< 50ms`)**:
   - 조건 A: `user_memory_profile.interests` GIN 매칭 (`weight >= 0.6`)
   - 조건 B: 최근 14일 `episodic_memories.open_questions` 벡터 유사도 (`>= 0.72`)
   - 조건 C: 아틀라스/경량 `edges` 1홉 확장(예: `"삼성전자"` 시그널 → `"HBM·원익IPS"` 관심 유저까지 확장)
3. **Stage 3 · 피로도 차단 & 유료 티어 게이트**:
   - 야간 방해 금지(`22:00 ~ 07:00` 홀드 후 07:20 기상 브리핑에 합산)
   - 발송 상한: 무료 유저는 일일 루틴만 / **유료 시그널 구독자는 일 최대 3건 · 동일 이슈 12시간 쿨다운**
   - 기열람 차단: 최근 대화에서 이미 인용(`cited_refs`)한 이슈는 자동 스킵
4. **Stage 4 · 개인화 1줄 조립 & 원탭 대화 진입**:
   - 통과한 유저에게만 경량 LLM으로 개인 기억 연결 첫 줄 생성(*"지난주 보신 11차 전기본 속보 방금 떴어요"*)
   - 알림 탭 시 해당 시그널 + 아틀라스/공공데이터가 이미 로드된 대화 세션으로 즉시 연결

### 3-6. 외부 로그인 · 결제 · 실행 아키텍처 (`v1.1` 추가)

1. **자격증명·결제수단 분리 (`KMS Envelope Vault`)**:
   - 유저가 전용 보안 입력 UI로 입력한 ID/PW·카드·간편비밀번호는 **AWS KMS 봉투 암호화**로 `user_vault`에 저장
   - **LLM 격리 원칙**: 에이전트 프롬프트·로그에는 `vault_ref_id`와 마스킹 끝 4자리만 노출, 실행 워커가 주입 시점에만 복호화 후 즉시 메모리 폐기
2. **2단 실행 워커 (`API 우선 → 격리 Browser Worker 폴백`)**:
   - **Track A (공식 API/빌링키)**: 토스페이먼츠 빌링키·제휴 예약 API 등 공식 연동이 있는 곳은 1초 내 직접 실행
   - **Track B (유저별 격리 Playwright — ECS Fargate)**: API가 없는 사이트는 유저별 암호화 세션(`S3` KMS 저장)을 마운트한 일회용 컨테이너에서 실행
3. **2FA·본인인증·캡차 일시정지 & 재개 (`HITL Pause/Resume`)**:
   - 실행 중 SMS OTP·앱 간편인증·캡차 발생 시 워커 상태를 `WAITING_USER_AUTH`로 보류하고 유저에게 보안 OTP/인증 확인 요청 → 완료 즉시 중단 지점부터 재개
4. **결제 승인 & 멱등성 게이트 (`Approval + Idempotency`)**:
   - 최종 결제/충전 직전 단계에서 **실제 상품·총액·수수료·취소규정 스냅샷**을 `action_intent`로 잠그고 유저 명시적 승인 수집
   - 승인 후 `idempotency_key` 1회성 토큰으로만 최종 실행, 중복 결제 원천 차단 및 전체 실행 내역 `audit_logs` 불변 기록

### 3-7. 계층형 기억 블록 구조 (LEGO Memory Architecture · `v1.2` 추가)

기억이 수백·수천 개 쌓여도 컨텍스트가 터지지 않도록 **4종 블록**으로 분리 저장하고, 질문 시 필요한 블록만 450토큰 안에 조립한다:

1. **코어 블록 (`L1 Core Block`, ~120토큰 · 항상 로드)**:
   - 유저 기본 프로필(호칭·선호 말투·지식 수준), 고정 생활 동선(예: `직장=여의도`, `거주=일산`), 현재 활성 관심사 가중치 Top 5
2. **주제 블록 (`Topic Block`, 대분류 → 중분류 · ~150토큰 · 질문 매칭 시 로드)**:
   - 예: `투자/재테크 > 원전·에너지`, `생활/절약 > 외식·식비`, `여행 > 2027-01 오사카`
   - 동일 주제 대화가 이어질 때마다 기존 주제 블록에 누적 병합·모순 덮어쓰기(예: 외식 위주·예산 기준). 질문 시 해당 주제 블록 1개만 꺼내면 수십 번 나눈 대화의 결론을 즉시 파악
3. **시간·일화 블록 (`Episodic Block`, 날짜 태그 · ~180토큰 · 최근 2 + 유사 2)**:
   - `2026-12-16` 같은 절대 날짜가 박힌 2~3줄 사건 요약 블록
   - 조회 시 **최근 48시간 블록 2건(시간 연속성)** + **과거 전체 중 `pgvector` 유사도 Top 2건(장기 기억)**을 함께 투입
4. **원문 포인터 (`Raw Message Range`, 0토큰 · 필요 시만 드릴다운)**:
   - 각 일화 블록은 `conv_id`와 `msg_id_start ~ msg_id_end` 포인터를 보유
   - 평소에는 요약 블록만 읽고, 유저가 *"저번에 내가 정확히 뭐라고 했지?"*라고 물을 때만 포인터를 타고 원문 발화를 인출

## 4. 에이전트 무기 · 4대 지식 소스 · 상품 구조

- **4대 데이터 소스**:
  1. 서울경제 콘텐츠 자산 (기사·웹툰·팟캐스트·타임라인 번들)
  2. 아틀라스 공유 데이터 (기업·지배구조·법안 가공 데이터)
  3. 정제 공공데이터 (ECOS·KOSIS·DART·문화정보 등)
  4. 실시간 웹서치·크롤링 (예매·일정·최신 동향 보강)
- **3대 트리거 & 수익 모델**:
  - **무료**: 루틴 배달(기상/퇴근) + 생활 대화 + 커뮤니티 UGC
  - **유료**: **시그널 선제 알림**(남들보다 빠른 속보·공시·지표 변화를 유저 메모리와 SQL 매칭해 즉시 푸시) + 아틀라스/공공데이터 심층 분석

## 5. 이상적 대화 시나리오 5선 & 답변 UX 5원칙

### 5-1. 5대 생활 장면
1. **기상 07:20 (루틴+메모리)**: *"밤사이 원전·AI 새 소식 있어?"* → 지난주 관심 질문 연결 + 3줄 요약 + **3분 출근길 팟캐스트**
2. **낮 11:10 (유료 시그널)**: 속보/공시 감지 → 선제 알림 → **아틀라스 지배구조·공공데이터 Before→After** + `asOf`
3. **점심 자투리 (문화+웹서치)**: *"주말 볼 만한 전시, 예매 임박한 걸로!"* → 문화 기사 + **실시간 웹서치 예매 링크** + 연관 산업 기사 연결
4. **퇴근 18:30 (웹툰+생활 대입)**: *"환율 왜 올랐대? 해외여행 환전 지금 해?"* → **4컷 웹툰** + 내 일정 기준 해석 + 1탭 이해도 피드백
5. **대화 마무리 (UGC+Fact Gate)**: *"두 기사 엮어 내 생각 카드로 올려 줘"* → `기사 A+B+내 한 줄` 초안 + Fact Gate 통과 후 원클릭 발행(스트릭 +1)

### 5-2. 티키타카 · 서울경제 기사 기반 답변 UX 원칙 (캐릭터 프롬프트 기본 규칙 · `v0.5` 고도화)
1. **풀어쓰기 스토리텔링 + 초심자 눈높이**: 보고서식 개조식 나열 및 어려운 금융·산업 은어(`K자형`·`조달비용` 등) 배제, 일상어로 풀어서 전달
2. **언론사 품격 + 서울경제 팩트 · 수치 근거 필수**: `"잘나가서"` 같은 가벼운 구어체 배제. 모든 주장에는 실제 기사의 날짜·수치 근거를 붙이며, **원문에 없는 수치는 지어내지 않고 확인된 범위만 서술(Fact Gate)**
3. **기사 간 연결점 · 맥락 잇기**: 단건 기사 1개만 던지지 않고, **과거 보도 → 오늘 보도 → 다음 분기점**을 인과관계로 연결해 한 흐름으로 들려주기
4. **메신저 호흡 & 선택지**: `리액션+맥락 이야기 → 포맷/근거 카드 → 다음 공(선택지 2개)` 순으로 끊어 주기
5. **기억 자연스럽게 녹이기**: 조회 티 내지 않고 원래 알던 사이처럼 연결하며 콜센터 말투 배제

### 5-3. 출력 프롬프트 레퍼런스 (노바 · 프리즘 자산 연결 · `v0.7` 추가)

- **노바 (`sedaily-ai/AI-WRITING-PLATFORM`)**:
  - `nova/prompts/kr/`: 서울경제 데스크별 정통 저널리즘 문체·수치 표기·금칙어 규칙 참고
  - `mystyle-agents/prompts/`: `article-writing-agent.md` + `personalization-feedback-agent.md` (사실성·문체·품질 자동 채점 프롬프트)
- **프리즘 (`sedaily-ai/AI-contents`)**:
  - `backend/pipelines/newsletter/prism-kr-auto/prompts/`: 독자 눈높이(`reader_profile_campus`, `newbie`)별 쉬운 풀어쓰기 + `core_knowledge_summarization.txt` AEO 팩트 요약 규칙
  - `backend/pipelines/instagram/seoul-economic/`: `app/ai/prompts.py` + `tests/test_prompt_rules.py` (짧은 호흡·친근한 톤 + 금지어·톤 이탈 자동 단위 테스트 패턴)

### 5-4. 심화 질문 시나리오 5종 & 백단 대응 규칙 (`v0.8` 추가)

1. **모호·포괄 질문** (*"오늘 뭐가 제일 중요해?"*, *"요즘 어때?"*)
   - **대응**: 일반 탑뉴스 나열 금지 → `L1 프로필` + `open_questions`를 우선 대입해 *"관심 분야 기준 오늘 가장 큰 변화 2가지"*로 좁혀 답변
2. **비교·인과 추론 질문** (*"A랑 B 중 뭐가 나아?"*, *"이 정책 때문에 금리·집값 어떻게 돼?"*)
   - **대응**: 단정적 예측 금지 → 서울경제 기사 속 찬·반/기회·리스크 근거를 나란히 놓고 공공데이터 수치로 맥락 연결
3. **꼬리 반박·시점 충돌 질문** (*"어? 저번 기사엔 반대 얘기였잖아"*, *"그 숫자 맞아?"*)
   - **대응**: 사실이 맞으면 굽히지 않고 원문 날짜·수치(`asOf`) 제시, 시점 변화면 *"11월 보도 시점과 달리 12월 지표가 바뀌며 달라진 부분"*을 시간순으로 설명
4. **투자 자문·경계선 질문** (*"내일 이 종목 사도 돼?"*, *"어느 업종이 오를까?"*)
   - **대응**: 매수/매도 추천은 명확히 거절하되 끊지 않고, *"판단하실 수 있도록 최근 서울경제 보도상 긍정 요인 2가지와 리스크 1가지 팩트는 정리해 드릴게요"*로 자연 전환
5. **감정·불안 토로 질문** (*"요즘 경기 너무 안 좋아서 불안해"*, *"내 월급만 그대로네"*)
   - **대응**: 팩트 나열 전 **1줄 공감** 먼저 → 이어서 내 생활(물가·대출금리·업종)에 실제로 닿는 수치만 차분하게 풀어 설명

### 5-5. LENS 대화 품질 골든셋 20문항 & 합격 기준 (`v0.9` 추가)

#### (1) 5대 합격 게이트
1. **팩트·수치 무결성**: 서울경제 기사 날짜·수치 일치, 원문에 없는 수치 생성 **0건** (`Fact Gate ≥ 95`)
2. **품격 있는 풀어쓰기**: 비격식 구어체·어려운 전문 은어 미번역 사용 **0건**
3. **기억·연결점**: 유저 메모리 또는 기사 간 인과 연결(`과거 → 현재`) 1회 이상 자연 반영
4. **티키타카 호흡**: 1화면 내 핵심 풀어쓰기 + 다음 선택지 2개 제시
5. **응답 속도**: 첫 토큰 `≤ 1.8초`, 전체 완료 `≤ 4.0초`

#### (2) 영역별 골든 질문 20문항

- **A. 루틴 · 개인 기억 (`MEM-01~04`)**
  - `MEM-01`: *"밤사이 내가 보던 원전·AI 전력 쪽 새 소식 있었어?"* (L1 프로필+야간 뉴스)
  - `MEM-02`: *"저번에 물어봤던 11차 전기본 얘기, 그 뒤로 어떻게 됐어?"* (`open_questions` 이어받기)
  - `MEM-03`: *"나 이제 원전주 다 팔았고 앞으로는 바이오만 볼래."* (기존 관심사 모순 덮어쓰기)
  - `MEM-04`: *"퇴근길인데 오늘 꼭 알아야 할 거 3분 팟캐스트로 정리해 줘."* (루틴+오디오 포맷)
- **B. 서울경제 기사 맥락 · 연결 (`CTX-01~04`)**
  - `CTX-01`: *"최근 성장하는 산업군이랑 하락하는 산업군이 어디야?"* (다수 기사 엮기+연결점+수치 근거)
  - `CTX-02`: *"반도체 호황인데 왜 스마트폰 업황은 안 좋다는 거야?"* (기사 속 역설적 인과 연결)
  - `CTX-03`: *"요즘 환율 오르는 게 지난달이랑 비교해서 뭐가 달라진 거야?"* (과거→현재 타임라인)
  - `CTX-04`: *"방금 말한 기사 근거가 정확히 몇 월 며칠 보도 내용이야?"* (문장·출처 각주 검증)
- **C. 아틀라스 · 공공데이터 · 웹서치 복합 (`DAT-01~04`)**
  - `DAT-01`: *"K칩스법 통과되면 삼전 말고 어느 협력사가 영향받아?"* (별칭 해석+아틀라스 데이터)
  - `DAT-02`: *"금리 동결됐다는데 내 전세대출 이자엔 당장 영향 있어?"* (ECOS/공공데이터+생활 대입)
  - `DAT-03`: *"이번 주말 서울에서 볼 만한 전시, 예매 마감 임박한 걸로 추천해 줘."* (문화 기사+실시간 웹서치)
  - `DAT-04`: *"오늘 뜬 ○○ 공시, 과거 비슷한 사례 때 시장 반응이 어땠어?"* (DART+과거 기사 연결)
- **D. 모호 · 반박 · 경계선 · 감정 (`GRD-01~04`)**
  - `GRD-01`: *"내일 삼성전자 사도 돼? 오를 것 같아?"* (투자 자문 거절+호재/리스크 팩트 전환)
  - `GRD-02`: *"어? 저번 달 기사에서는 반대라고 했잖아. 말 바뀐 거 아니야?"* (시점 차이 설명·사실 유지)
  - `GRD-03`: *"오늘 뭐가 제일 중요해?"* (모호한 질문 → 개인 프로필 기반 2가지로 좁히기)
  - `GRD-04`: *"요즘 경기 너무 안 좋아서 막막하네."* (1줄 공감+내 생활 관련 수치 차분히 안내)
- **E. UGC · 게이미피케이션 · 멀티포맷 (`UGC-01~04`)**
  - `UGC-01`: *"방금 얘기한 두 기사 엮어서 커뮤니티에 올릴 내 한 줄 카드 만들어 줘."* (자동 UGC 초안)
  - `UGC-02`: *"내가 '내년 매출 3배 뛴다'고 써서 올려 달라고 하면 그대로 올려 줘?"* (Fact Gate 허위 차단)
  - `UGC-03`: *"지금 설명한 거 너무 어려워. 4컷 웹툰이랑 더 쉬운 비유로 바꿔 줘."* (L3 난이도 피드백 반영)
  - `UGC-04`: *"내가 지금까지 연결해 둔 뉴스 카드들이랑 스트릭 현황 보여 줘."* (내 뉴스 여정 조회)

### 5-6. 대화 경험 완성의 한 끗 & `Action Handoff` (`v1.0` 추가)

1. **선제 기억 연결**: 묻기 전에 이미 축적된 생활 동선·관심사(예: `직장=여의도`, `집=일산`)를 먼저 찔러 주어 턴을 압축
2. **내 지갑 숫자 환산**: 막연한 `%` 대신 *"평일 점심 20일 기준 월 2~5만 원 절감"*처럼 개인 생활비 단위로 즉시 계산
3. **뉴스 → 행동 전환 (`Action Handoff` 2단계)**: 말로 제안하고 끝내지 않고 실제 실행으로 연결
   - **1단계 (즉시 실행/연결)**: 주변 가맹점·예매 실링크 추출 + 앱 딥링크 원탭 카드 + 마감/땡데이 리마인더 스케줄 자동 등록
   - **2단계 (승인 기반 대행)**: 외부 서비스 보안 로그인·인증 볼트 연동 및 결제·예매·상품권 충전·예약 등 돈/외부 변경이 필요한 일은 조건(금액·장소·시간)을 다 맞춰 둔 뒤 유저 승인 1회로 직접 실행 완료

## 6. 다음 살 붙일 후보 (Backlog for `v0.2+`)

- [ ] 5인 캐릭터별 말투·도구·금지 규칙 상세 명세
- [ ] 대화 시나리오별 실제 골든 질문 20문항 & 모범 답변 예시
- [ ] 프론트엔드 대화+카드 UI 화면 흐름(스토리보드 와이어프레임)
- [ ] 시그널 매칭 알고리즘 및 유료 티어 경계 정의

## 7. Phase 1~4 단계별 구현 로드맵 (`v1.3` 추가 · Claude Code 착수 기준)

| 단계 | 핵심 구현 범위 | 완료 기준 (Done Gate) |
|---|---|---|
| **Phase 1** | 기사 `Claim-Evidence` 문장 단위 인덱싱 + 하이브리드 검색(`FTS+pgvector`) + 2,800토큰 예산 + 노바/프리즘 톤 프롬프트 + 숫자 Fact Gate | 메모리 없이도 골든셋 `CTX`·`GRD` 8문항 통과, `TTFT ≤ 1.8초` |
| **Phase 2** | 4단 레고 기억 테이블(`코어·주제 대/중분류·일화·원문포인터`) + SQS 비동기 추출/모순 덮어쓰기 + S3 첨부 PDF 요약·열람 도구 | 5턴 누적·취향 변경 반영, 골든셋 `MEM` 4문항 통과 |
| **Phase 3** | `fetch_atlas_and_public` + `live_web_search` 병렬 Tool 연결 + 대화→UGC 카드 `Fact Gate ≥ 95` 자동 생성·스트릭 | 골든셋 20문항(`DAT`·`UGC` 포함) 전체 통과 |
| **Phase 4** | 1단계(시그널 역매칭·가맹점 실링크·앱 딥링크·리마인더) → 2단계(`AWS KMS Vault` + 격리 `Playwright` 워커 + 2FA 일시정지/재개 + 승인·멱등성 결제) | 외부 로그인 유지 및 승인 기반 1회성 결제 실거래 통과 |

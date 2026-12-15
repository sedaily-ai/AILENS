# AI LENS — 에이전트 구독·MCP 과금 근거용 KPI 및 트래킹 스펙

작성: 문영광
작성일: 2026-12-15
목적: 웹사이트 직접 방문(GA4/Clarity)만으로는 측정 불가능한 **AI 에이전트 경유 소비·구독·피드백 루프**를 정량화하여, 향후 **에이전트 구독 및 MCP 호출 과금의 객관적 근거 데이터** 확보

---

## 1. 핵심 문제 정의 (Before → After)

| 구분 | 기존 웹 지표 (Before) | 에이전트·MCP 지표 (After) |
| --- | --- | --- |
| **수신 주체** | 사람 브라우저 직접 접속 (`page_view`) | 독자의 AI 에이전트·MCP 클라이언트 (`fetch` / `tool_call`) |
| **현재 맹점** | Clarity 봇 필터로 제외(30일 1,693세션), GA4 미집계 | 토큰·API 키 기반 **유효 구독자·호출량 정밀 집계** |
| **독자 가치 측정** | 단순 체류시간·클릭 수 | **에이전트 연속 수신율(리텐션)** + **원문 인용 클릭** + **요청 반영률** |
| **과금 근거** | 광고 단가(CPM) 중심 — 저단가 한계 | **호출 단가·구독 티어·맞춤 파이프라인 과금 근거** 확보 |

---

## 2. 에이전트 친화 통과 구조 (개발 3원칙)

1. **전용 엔드포인트 분리**
   - HTML 크롤링 대신 `llms.txt` 및 전용 JSON/RSS 피드(`/api/agent/letters`, `/api/agent/timeline`) 또는 MCP 도구 제공.
   - CloudFront/WAF에서 악성 스크래퍼는 Rate Limit 유지, 등록된 에이전트 토큰·UA는 정상 통과(`200 OK`) 보장.
2. **구독자·에이전트 식별 키 발급**
   - 독자(개인/기업) 또는 에이전트별 고유 키(`sub_token` 또는 MCP `api_key`) 발급.
   - 동일 키로 들어오는 호출을 **1명의 활성 구독자** 단위로 묶어 리텐션·사용량 추적.
3. **인용 출처 추적 파라미터 표준화**
   - 에이전트 응답 내 원문·타임라인 링크에 `?utm_source=agent&sub={token_hash}` 자동 부착.

---

## 3. 신규 핵심 KPI 4종 (과금 근거 지표)

| KPI | 정의 | 과금·사업적 의미 |
| --- | --- | --- |
| **1. 에이전트 활성 구독자 (`Agent Active Subscribers`)** | 일/주 단위 `200 OK`로 레터·기사를 1회 이상 정상 수신한 고유 `sub_token` 수 | 웹사이트 MAU 외 **실제 배달 도달 독자 규모** 입증 (구독 티어 기준) |
| **2. 에이전트 연속 수신율 (`Agent Retention`)** | 7일/30일 연속으로 정기 수신을 유지한 `sub_token` 비율 | 독자가 AI 비서에게 끄지 않고 계속 받아보는 **실질 만족도·해지 방어력** |
| **3. 에이전트/MCP 호출량 (`Billable Tool/Feed Calls`)** | 엔드포인트·도구별(`단건 기사`, `레터 번들`, `타임라인 맥락`, `지수+일정 패키지`) 정상 응답 수 | MCP 유료화·B2B API 종량제/구간제 **정산 원장 데이터** |
| **4. 피드백 반영 및 역유입 (`Feedback-to-Pipeline & Click`)** | ① 독자 요청 주제 반영 건수 ② 에이전트 링크 경유 원문 클릭(`Agent-to-Human`) | **"독자가 조종하는 뉴스룸"** 차별화 및 고몰입 트래픽(3~8분 체류) 가치 증명 |

---

## 4. 최소 트래킹 로그 스키마 (DynamoDB / JSONL)

```json
{
  "event": "agent_fetch | mcp_tool_call | agent_human_click | feedback_submit",
  "timestamp": "2026-12-15T07:10:03+09:00",
  "subscriber_id": "sub_hash_xxx",
  "agent_type": "pickle | chatgpt | claude | custom_mcp",
  "endpoint_or_tool": "/api/agent/letters",
  "topic_tags": ["doosan-enerbility", "btc", "us-policy"],
  "http_status": 200,
  "response_items": 4,
  "billable_tier": "standard_bundle"
}
```

---

## 5. 단계별 실행 로드맵

- **Phase 1 (현재 · 0원 컨시어지 실험)**: 피클이 1호 독자(문영광) 에이전트로 매일 `07:20` 맞춤 브리핑 배달 및 피드백 수집 → 독자 요청 패턴·타임라인 수요 검증
- **Phase 2 (경량 피드 + 로그 적재)**: `ailens.sedaily.ai`에 토큰 기반 `/api/agent/letters` 엔드포인트 및 `agent_fetch` 로그 1개 추가 → 실측 대시보드(GA4/Clarity + 에이전트 구독) 분리 집계
- **Phase 3 (MCP·과금 연동)**: `AI-atlas`와 동일한 MCP·토스 결제 구조로 에이전트 구독/호출량 기반 유료 플랜 연결

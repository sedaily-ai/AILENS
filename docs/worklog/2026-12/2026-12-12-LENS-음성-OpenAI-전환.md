# 2026-12-12 LENS 음성 Polly → OpenAI(gpt-4o-mini-tts) 전환

작성: 영광님 요청으로 Claude Code가 작성
관련: 브랜치 `feat/lens-openai-tts`(커밋 a0e06bdf), PR #317(OpenAI 크레딧 현황), 텍스트 비교 결정(`2026-12-12-LENS-텍스트-OpenAI-소규모-비교.md`, 텍스트는 Sonnet 5 유지)

## 배경

- 영광님 요청: "렌즈쪽 polly를 변경", "변경만 하면 됩니다". OpenAI 지원 크레딧(잔액 약 $4,955, 12/31 만료)으로 AWS 현금을 줄이는 목적.
- 허브 쪽 시험(같은 날): `gpt-4o-mini-tts`, 남성 `onyx`, 해설자 톤 지시문, 재인식 정확도 97~100%.
- 12/12 OpenAI 프로젝트 `AI_LENS` 모델 허용을 "전체 허용"으로 변경(영광님). 이전에는 이미지 모델 1개만 허용돼 텍스트·TTS가 403이었다.

## 한 것

- `pipelines/common/openai_tts.py` 신설: 크레딧 키 `ai-labs/openai-webtoon-image`(같은 AI_LENS 프로젝트), 1200자 문장 단위 분할, `[openai tts usage]` 로그.
- 팟캐스트(`podcast_voice.py`)와 영상 미리듣기(`video_settings.py`)에 provider `openai` 추가. OpenAI 실패 시 Polly로 다시 읽는다.
- 영상 렌더(`tts.ts`·`resolveAudio.ts`): `openai` 합성. 두 번 재시도 후 실패하면 Google과 같은 방식으로 영상 전체를 Polly로 다시 읽는다(한 영상에 목소리 섞임 방지).
- admin Lambda 번들 복사 목록에 `openai_tts.py` 추가.
- 태스크 역할 권한: frontpage·mustknow 모두 `ai-labs/openai-webtoon-image` 읽기 권한 있음(운영 IAM 확인).

## 측정 [사실·추정]

| 항목 | Polly Seoyeon generative | OpenAI gpt-4o-mini-tts(onyx) |
|---|---|---|
| 대본 444자 | $0.013 (100만 자당 $30) | 61.5초, 합성 9.7초, 약 $0.015 (분당 $0.015 기준 추정) |
| LENS 주 비용 | AWS 현금 약 $4 | 크레딧 약 $5 |
| 12/12~12/31 | 현금 약 $11 | 크레딧 약 $15 |

- 단가는 비슷하고, 지불 수단만 AWS 현금 → OpenAI 크레딧으로 바뀐다. 1월부터 크레딧이 없으면 Polly로 되돌리는 쪽이 약간 싸다.
- OpenAI 음성 API는 응답에 사용량을 주지 않아 금액은 길이 기준 추정이다. 사용량 화면으로 대조 필요.

## 운영 반영

- 이미지 `sedaily-lens-frontpage-auto:latest` 재배포(frontpage·mustknow 공용).
- 발행 설정 `podcast-voice`·`video-settings`의 `## PROVIDER`를 `polly` → `openai`로 변경(lens-cms-api 내부 API, 새 버전 활성화).
- 되돌리기: 두 문서의 PROVIDER를 `polly`로(관리자 화면 또는 같은 API). 코드 배포 불필요.

## 비용계획 PDF

- `2026-12-w2_비용계획_전달용.pdf` 2·4쪽 갱신(생성 스크립트 `src/build_cost_voice.py`, 이전본은 `수정-6`).
- LENS: 음성(Polly) $18.47 → $0, AWS 주 $95 → $91, 월 $410 → $395(-78%), 12/12~12/31 $270 → $260. OpenAI 크레딧 $110 → $125(이미지 $110 + 음성 $15).
- 전체: 월 $740 → $720(-73%), 12월 OpenAI 크레딧 $350 → $365(최대 $605).

## 결정

- 음성은 OpenAI로 전환한다(크레딧 기간). 텍스트는 Sonnet 5 유지(앞 결정 그대로).

## 다음

- [ ] 12/13 07:00 1면 회차 로그에서 `[openai tts usage]`, 폴백 여부, 팟캐스트·영상 길이 확인.
- [ ] 관리자 화면 음성 탭은 openai 선택지를 아직 모른다. 화면에서 저장하면 PROVIDER가 polly로 덮일 수 있으니 이 기간엔 음성 설정 저장 금지(또는 admin 화면에 선택지 추가).
- [ ] 12/31 크레딧 만료 전 PROVIDER를 polly로 되돌릴지 결정(1월부터는 Polly가 약간 쌈).
- [ ] 브랜치 push·PR(승인 후). main 자동 배포가 `:latest`를 이 변경 없이 덮어쓰지 않도록 머지가 필요하다.

## 추가 — 비용계획 PDF 시나리오 개편 (같은 날)

- 영광님 요청: 운영비용(AWS 현금)과 OpenAI를 나누고 보수적·일반적·공격적으로 잡되, 본문은 일반적, min~max 범위 표기.
- `src/build_cost_scen.py`로 1~6쪽 전부 HTML 재생성 → `수정-8` = `전달용`(이전본 `수정-7`).
- 정의: 공격적 = 추가 절감·사용량 감소(min), 일반적 = 12/12 실측 추세, 보수적 = 사용량 증가·절감 미확정(max).

| 항목 | 공격적 | 일반적 | 보수적 |
|---|---:|---:|---:|
| 운영비용 월(1월~, AWS 현금) | $595 | $720 (-73%) | $870 |
| 12월 AWS 현금(12/12~12/31) | $395 | $480 | $580 |
| 12월 OpenAI 크레딧 | $240 | $365 | $645 |
| 1월~ OpenAI 현금(월) | $355 | $535 | $940 |

- LENS: AWS 월 $350 / $395 / $455, OpenAI 12월 크레딧 $95 / $125 / $165. 가정은 `build_cost_scen.py` 머리 주석.

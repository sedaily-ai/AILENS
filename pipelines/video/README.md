# pipelines/video — AI LENS 영상 포맷 렌더러

기사 원문에서 나온 영상 각본 JSON(`admin/frontend`의 프롬프트 드로어 →
"영상" 채널로 생성)을 실제 mp4로 렌더링하는 독립 Remotion 프로젝트.
`docs/evaluation/4format-samples/`의 각 샘플 폴더가 이 도구로 만든 영상을
가리킨다(예: `2026-08-11-빵지순례/라운드2_산출물/영상_각본.md`).

`out/`(렌더된 mp4), `public/audio/`(TTS 캐시), `data/*.resolved.json`(TTS 해석 후 캐시)은 재생성 가능한 산출물이라 `.gitignore`에 있고 저장소에는 없다.

## 요구사항

- Node.js, `ffmpeg`(로컬 PATH에 있어야 함)
- AWS 자격 증명(Polly, S3) — 기본 음성은 Amazon Polly이며, 발행 설정에서 ElevenLabs를 고르면 해당 API 키가 필요하다.

## 명령어

```bash
npm install

# 각본 JSON → mp4 (TTS + 렌더까지 한 번에)
npm run render -- --input data/<script>.json --format horizontal --output out/<name>.mp4
# --format vertical 도 가능 (1080x1920). --skip-tts로 TTS 재합성 생략 가능(캐시 재사용)

# TTS만 먼저 확인하고 싶을 때
npm run tts:resolve -- --input data/<script>.json

# Remotion Studio로 컷 단위 미리보기
npm run dev
```

## 각본 JSON 스키마

`src/lib/schema.ts` (zod)가 정본. 컷 타입 10종(opening/stat/diagram/photo/chart/
highlight/closing/compare/donut/rank)과 각 타입별 `data` 필드는 admin 쪽 video 프롬프트
(`PROMPT#video/published`, 파일시스템 폴백은
`service/backend/prompts/video/published.md`)의 "렌더용 JSON" 출력
형식과 반드시 일치해야 한다 — 프롬프트를 고치면 이 스키마도 같이
봐야 한다(또는 반대로).

아이콘은 자유 문자열이 아니라 `src/components/Icon.tsx`의 화이트리스트
안에서만 실제로 렌더된다 — 목록에 없는 키는 조용히 물음표(HelpCircle)로
빠진다. 새 아이콘이 필요하면 lucide-react에 실제로 존재하는지 확인 후
이 파일에 추가한다.

## 배경

`docs/product/4format-persona-system.md`(영상 포맷의 소비 맥락·페르소나
근거), `docs/evaluation/4format-evaluation-system.md`(영상 rubric),
`docs/evaluation/4format-samples/README.md`(샘플 라운드 기록 방식) 참고.

## 펭귄 웹툰과 연결하는 21초 퀴즈

- 공통 발행 함수는 작업 이름이나 시간과 관계없이 `VIDEO_MODE=webtoon`을 기본으로 사용한다. `VIDEO_MODE=news`로 기존 뉴스 영상을 선택할 수 있다. 퀴즈 영상 적용 조건은 펭귄 각본과 이미지 8장이 모두 있고 현재 영상 음성 제공자가 OpenAI인 경우다.
- 누락 영상 복구와 `scripts/repair_missing_formats.py --apply --only video --redo <원문 URL>`도 같은 함수를 사용한다. 기존 8컷·퀴즈를 재사용하고 원문에서 근거 문장을 다시 추출한다. 편집자가 각본을 직접 전달하는 CMS 영상 랩은 별도 경로다.
- 이 경로에서 `PENGUIN_QUIZ_VIDEO=0`으로 끄면 기존 웹툰 영상으로 바로 진행한다. 기본값은 `1`이다. 퀴즈의 원문 검증, 교열, 음성 대조, 렌더 중 하나가 실패해도 기존 웹툰 영상과 뉴스 영상의 순서를 유지한다.
- 웹툰에 공개한 두 보기와 정답의 순서는 그대로 쓴다. 영상 전용 모델이 각 장면의 대사와 근거 ID, 사용할 그림 번호를 고른다. 각본과 사실 대조는 최대 세 차례 진행한다. 반려된 장면은 역할과 원문 근거를 대조해 다시 쓴다. 제목 수치를 본문에서 확인할 수 없으면 검증한 퀴즈 질문을 사용한다.
- 원리 실험·숫자 퀴즈·상황 실험·전후 비교를 지원한다. 사각 패널과 전월세 모형에는 전용 동작이 있다. 다른 소재는 원 웹툰 컷과 화면 문구를 조합한다. 수치가 없는 질문은 숫자 확대 대상에서 제외한다.
- 0초 질문, 2초 선택, 5초 정답과 이유, 10초 기사 맥락, 14초 조건, 18초 같은 기사 웹툰으로 이어지는 질문. 마지막 안내는 영상 안의 문구이며 클릭 가능한 버튼은 재생 화면에서 제공한다.
- 음성은 장면 단위로 합성한다. 길이가 맞지 않으면 해당 장면을 한 번 더 합성한다. 한국어 받아쓰기 대조는 기존 웹툰 영상의 유사도 검사를 사용하므로 발음과 숫자 정확성을 완전히 보장하지 않는다.
- 기존 발행 함수가 읽는 파일은 `video.mp4`, `thumb.jpg`, `script.json`이다. 외부 숏폼 게시나 성과 수집은 이 경로에 포함하지 않는다.

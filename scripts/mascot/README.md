# 마스코트(펭귄) 이미지 제작 스크립트

홈 투표판의 펭귄 이미지(`service/frontend/public/mascot/*.webp`, 25장)를 만든 도구. 결과 이미지는 이미 `public/mascot/`에 있으므로 다시 만들 일이 없으면 쓰지 않는다.

## 구성

- `ref.jpeg`: 원본 캐릭터(새싹 해커톤 펭귄, 3D 렌더)
- `base.png`: 기준 캐릭터. 원본을 플랫 2D 마스코트로 다시 그린 후보 2번(투명 PNG)
- `gen.py`: 기준 이미지를 참조로 넣어 이미지 생성. `python3 gen.py <이름> base.png,ref.jpeg <프롬프트 파일> [장수]`
- `combo.py`: 시간대 4 × 형태 4 = 조합 16장 생성. `python3 combo.py <walk|lunch|commute|bed> [text comic sound video ...]`
- `p_*.txt`: 포즈·장면 프롬프트. 공통 문장은 "기준 캐릭터를 그대로 두고 장면만 바꿔라"
- `crop.py`, `crop_each.py`: 투명 여백을 잘라 WebP로 저장. `crop.py`는 한 묶음을 합집합 박스로 잘라 크기와 발 위치를 맞추고, `crop_each.py`는 조합 16장을 각자 박스로 자름
- `sheet-*.png`: 비교용 시트(포즈, 장면, 조합)

## 쓰는 법

- 모델 `gpt-image-2.5-sunburst`(high), 키는 AWS Secrets Manager `ai-labs/openai-webtoon-image`(us-east-1)를 프로필 `yeonggwang`로 읽는다. 키는 출력하지 않는다.
- 결과 PNG는 `out/`에 쌓이고(`.gitignore`로 제외), `crop.py`·`crop_each.py`로 `service/frontend/public/mascot/`에 WebP로 넣는다.
- 한 번에 2장 호출 기준 출력 토큰 3,512개로 몇 센트 수준.
- 이미지 안에 글자를 넣지 않도록 프롬프트에 "NO text"를 둔다. 보라색 금지.
- 캐릭터 이름은 아직 없다. "펭수"는 EBS 기존 캐릭터라 쓰지 않는다.

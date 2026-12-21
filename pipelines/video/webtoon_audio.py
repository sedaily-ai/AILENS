"""웹툰 영상 각본의 컷별 TTS — 운영 발행 설정(video-settings: provider·보이스)을 그대로 따른다.

    python3 webtoon_audio.py --input script.json --out script.resolved.json
tts.ts 의 코드 기본값(Polly)을 쓰면 운영 보이스(OpenAI)와 달라지므로, 운영 렌더와 같은 video_settings.get_render_env()를 환경변수로 넘긴다.
OpenAI 키는 tts.ts 가 아니라 이 환경에서 읽는다(get_render_env 가 provider 별로 채움).
"""
import argparse
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "common"))
import video_settings  # noqa: E402


def main() -> None:
    ap = argparse.ArgumentParser(); ap.add_argument("--input", required=True); ap.add_argument("--out", required=True)
    a = ap.parse_args()
    env = {**os.environ, **video_settings.get_render_env()}
    print(f"TTS provider={env.get('TTS_PROVIDER')} voice={env.get('TTS_VOICE_ID')}")
    subprocess.run(["npx", "tsx", "scripts/webtoon-audio.ts", "--input", a.input, "--out", a.out], cwd=HERE, env=env, check=True)


if __name__ == "__main__":
    main()

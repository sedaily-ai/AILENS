"""팟캐스트 파이프라인 — 기사 1건 → 대본 + mp3.

1단계 대본(Bedrock Claude), 2단계 음성 합성(AWS Polly). 대본을 파일로 남겨
재실행 시 끝난 단계는 건너뛴다(webtoon과 같은 resume 관례). 성우·속도·음량은
admin CMS에서 조정하며 `common/podcast_voice.py`가 매 실행 fresh 조회한다.
합성 함수를 admin "음성 미리듣기"와 공유하므로 Polly 호출도 그 모듈에 둔다.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "common"))
import ddb_prompt
import podcast_voice
from bedrock_client import call_text
from claim_guard import build_numeric_guardrail, build_party_guardrail, podcast_script_issues, unsupported_numeric_claims, unsupported_party_terms
from text_utils import fix_hangul_typos, strip_code_fence

from bedrock_models import profile_arn  # noqa: E402
# 전용 프로파일 lens-podcast-sonnet-5(이전 lens-podcast-opus-5). admin/backend/routes/prompts.py의
# _CATEGORY_BEDROCK["podcast"]와 반드시 같은 ARN을 유지한다(admin 테스트와
# 실제 발행의 모델이 어긋나면 안 된다).
_SCRIPT_MODEL = profile_arn("podcast_sonnet5")  # lens-podcast-sonnet-5 (2026-10-11 Opus 5 → Sonnet 5, 3건 시험: 대본 길이·응답 정상)


def run_article(
    name: str, article_path: str, output_root: Path = Path("."), resume: bool = True
) -> Path:
    out = output_root / name
    out.mkdir(parents=True, exist_ok=True)
    article = Path(article_path).read_text(encoding="utf-8")
    tag = f"[{name}]"

    script_path = out / "대본.md"
    if resume and script_path.exists():
        print(f"{tag} 대본 재사용")
        script = script_path.read_text(encoding="utf-8")
    else:
        print(f"{tag} podcast 프롬프트 로드")
        guide = ddb_prompt.load_prompt("podcast")
        print(f"{tag} 대본 생성 중...")
        # 결과물 종류는 코드가 아니라 저장된 podcast 지침(system)이 정한다.
        script = call_text(
            guide,
            f"[입력 기사]\n{article}{build_numeric_guardrail(article, allow_explanatory_conversion=True)}{build_party_guardrail(article)}",
            model=_SCRIPT_MODEL,
        )
        unsupported = unsupported_numeric_claims(script, article)
        if unsupported:
            raise ValueError(
                f"{tag} 팟캐스트 대본에 취재 원문에 없는 고위험 수치가 있습니다: "
                + ", ".join(unsupported)
            )
        party_terms = unsupported_party_terms(script, article)
        if party_terms:
            raise ValueError(f"{tag} 팟캐스트 대본에 취재 원문에 없는 여야 표현이 있습니다: " + ", ".join(party_terms))
        # 음성 합성 전에 고쳐야 mp3와 접근성 텍스트(transcript)가 같이 맞는다
        script, rare = fix_hangul_typos(script)
        if rare:
            print(f"{tag} 대본 오타 후보 음절(사람 확인 필요): {''.join(rare)}")
        script_issues = podcast_script_issues(script)
        if script_issues:
            raise ValueError(f"{tag} 팟캐스트 대본 품질 검사 실패: " + " / ".join(script_issues))
        script_path.write_text(script, encoding="utf-8")

    mp3_path = out / "팟캐스트.mp3"
    if resume and mp3_path.exists():
        print(f"{tag} 음성 재사용")
    else:
        print(f"{tag} Polly 음성 합성 중...")
        text = strip_code_fence(script)
        audio = podcast_voice.synthesize(text)
        mp3_path.write_bytes(audio)

    print(f"{tag} 완료 — {script_path}, {mp3_path}")
    return mp3_path


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="기사 원문으로 팟캐스트 대본+음성 생성")
    parser.add_argument("name", help="출력 폴더명")
    parser.add_argument("article_path", help="기사 원문 텍스트 파일 경로")
    parser.add_argument("--output-root", default="output")
    parser.add_argument("--no-resume", action="store_true")
    args = parser.parse_args()
    run_article(
        args.name, args.article_path, Path(args.output_root), resume=not args.no_resume
    )

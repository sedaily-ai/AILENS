"""기사 한 건 → Bedrock 대본 → 팟캐스트 전용 Google 음성 MP3."""
import hashlib
import tempfile
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "common"))
import ddb_prompt
import podcast_voice
from bedrock_client import call_text
from claim_guard import CERTAINTY_GUARDRAIL, build_numeric_guardrail, build_party_guardrail, podcast_script_issues, unsupported_numeric_claims, unsupported_party_terms
from content_rules import build_content_rules, overstates_appeal
from content_style import common_problems
from prepublish_check import plain_text
from text_utils import fix_hangul_typos, strip_code_fence

from bedrock_models import profile_arn  # noqa: E402
# 전용 프로파일 lens-podcast-sonnet-5(이전 lens-podcast-opus-5). services/admin-api/routes/prompts.py의
# _CATEGORY_BEDROCK["podcast"]와 반드시 같은 ARN을 유지한다(admin 테스트와
# 실제 발행의 모델이 어긋나면 안 된다).
_SCRIPT_MODEL = profile_arn("podcast_sonnet5")  # lens-podcast-sonnet-5 (2026-10-11 Opus 5 → Sonnet 5, 3건 시험: 대본 길이·응답 정상)

# 대본 시도 횟수(첫 시도 포함). 2026-12-07 전에는 한 번 떨어지면 기사 전체 발행이 보류됐다.
# 대본 한 번 더 쓰는 비용은 텍스트 호출 1번(약 $0.02)이고, 보류된 기사는 다음 회차에 팩트시트·레터부터 다시 만든다.
# 2번째 시도에는 직전 반려 이유를 붙여 같은 실수를 고치게 한다(webtoon 각본 재시도와 같은 방식).
SCRIPT_ATTEMPTS = 2


def script_problems(script: str, article: str) -> list[str]:
    """발행을 막는 대본 문제 목록(검사 순서는 예전과 같다: 원문 밖 수치 → 여야 → 형식). 비어 있으면 통과."""
    problems: list[str] = []
    unsupported = unsupported_numeric_claims(script, article)
    if unsupported:
        problems.append("팟캐스트 대본에 취재 원문에 없는 고위험 수치가 있습니다: " + ", ".join(unsupported))
    party_terms = unsupported_party_terms(script, article)
    if party_terms:
        problems.append("팟캐스트 대본에 취재 원문에 없는 여야 표현이 있습니다: " + ", ".join(party_terms))
    if overstates_appeal(script, article):
        problems.append("불복 절차의 검토 가능성을 진행 중인 사실로 단정했습니다.")
    issues = podcast_script_issues(script)
    if issues:
        problems.append("팟캐스트 대본 품질 검사 실패: " + " / ".join(issues))
    return problems


def retry_note(feedback: str) -> str:
    """재작성 요청에 붙이는 반려 이유. 수치는 '원문 표기로 되돌리거나 빼라'까지 구체적으로 적는다."""
    return (
        "\n\n---\n[직전 대본이 반려된 이유 — 아래만 고쳐 처음부터 다시 쓴다]\n" + feedback[:1000] + "\n"
        "- 원문에 없는 수치로 걸린 숫자는 원문 표기 그대로 되돌리거나 문장에서 뺀다(소수 단위 합치기·반올림·새 비율 금지).\n"
        "- 금지 화자 표현은 주어 없이 다시 쓴다.\n"
        "- 금지 표현·과장어·내부 용어는 [공통 정보 규칙]대로 고친다(과장어 대신 늘었다·줄었다, 크기는 숫자로).\n"
        "- 첫 문장은 물음표로 끝나는 질문으로 쓴다."
    )


def run_article(
    name: str, article_path: str, output_root: Path = Path("."), resume: bool = True,
    *, script_only: bool = False,
) -> Path:
    # 발행 설정과 중지 여부를 유료 대본 생성 전에 확인한다.
    voice = None if script_only else podcast_voice.published_voice()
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
        # 결과물 종류는 코드가 아니라 저장된 podcast 지침(system)이 정한다.
        base_message = (f"[입력 기사]\n{article}{build_numeric_guardrail(article, allow_explanatory_conversion=True)}"
                        f"{build_party_guardrail(article)}{CERTAINTY_GUARDRAIL}{build_content_rules()}")
        feedback: str | None = None
        for attempt in range(1, SCRIPT_ATTEMPTS + 1):
            print(f"{tag} 대본 생성 중..." + (f" (재작성 {attempt - 1}/{SCRIPT_ATTEMPTS - 1})" if feedback else ""))
            message = base_message + (retry_note(feedback) if feedback else "")
            script = call_text(guide, message, model=_SCRIPT_MODEL)
            # 음성 합성 전에 고쳐야 mp3와 접근성 텍스트(transcript)가 같이 맞는다
            script, rare = fix_hangul_typos(script)
            if rare:
                print(f"{tag} 대본 오타 후보 음절(사람 확인 필요): {''.join(rare)}")
            problems = script_problems(script, article)
            # 4포맷 공통 문체·정보 검수(2026-12-21). 걸리면 다시 쓰게 하되, 마지막 시도에서도 남으면 로그만 남기고 진행한다.
            style = common_problems(script, article)
            if not problems and not style:
                break
            if attempt == SCRIPT_ATTEMPTS:
                if problems:
                    # 마지막 시도까지 남은 문제는 예전과 같은 문구로 올린다(로그 집계·탈락 사유 분류가 이 문구를 쓴다).
                    raise ValueError(f"{tag} " + problems[0])
                print(f"{tag} 공통 검수 미통과로 진행(사람 확인 필요) — {' / '.join(style)}")
                break
            print(f"{tag} 대본 반려 — {' / '.join(problems + style)}")
            feedback = "\n".join(problems + style)
        script_path.write_text(script, encoding="utf-8")

    # 이전 작업 디렉터리의 대본도 합성·재사용 전에 같은 기준으로 검사한다.
    if overstates_appeal(script, article):
        raise ValueError("불복 절차의 검토 가능성을 단정한 대본입니다.")
    if script_only:
        return script_path
    text = plain_text(strip_code_fence(script))
    mp3_path = out / "팟캐스트.mp3"
    marker = out / "팟캐스트.google.sha256"
    # 이전 Polly·OpenAI 음원이나 수정 전 대본을 재사용하지 않는다.
    signature = hashlib.sha256("\0".join([
        podcast_voice.google_tts.MODEL_ID, voice, podcast_voice.DIRECTION, text,
    ]).encode()).hexdigest()
    if (resume and mp3_path.is_file() and mp3_path.stat().st_size and marker.is_file()
            and marker.read_text(encoding="ascii") == signature):
        print(f"{tag} Google 음성 재사용")
    else:
        print(f"{tag} Google 음성 합성 중 (voice={voice})")
        audio = podcast_voice.synthesize(text, google_voice=voice)
        with tempfile.TemporaryDirectory(dir=out) as scratch:
            staged = Path(scratch) / mp3_path.name
            staged.write_bytes(audio)
            marker.unlink(missing_ok=True)
            staged.replace(mp3_path)
            marker.write_text(signature, encoding="ascii")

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

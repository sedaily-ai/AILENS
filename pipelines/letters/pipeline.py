"""레터 파이프라인 — 기사 1건 → 레터 텍스트.

Bedrock Claude를 1회 호출해 레터 텍스트 파일 하나를 만든다. S3 업로드와 CMS
반영은 범위 밖이다. 전용 inference profile `lens-letters-sonnet-5`(2026-10-11 전환, 이전 lens-letters-opus-5)를 사용해
다른 워크로드와 비용 추적이 섞이지 않게 한다. facts_extract.py는 별도로
sonnet-46 letters profile을 재사용한다.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "common"))
import ddb_prompt
from bedrock_client import call_text
from claim_guard import build_numeric_guardrail, build_party_guardrail, unsupported_numeric_claims, unsupported_party_terms
from text_utils import fix_hangul_typos

from bedrock_models import profile_arn  # noqa: E402
MODEL = profile_arn("letters_sonnet5")  # lens-letters-sonnet-5 (2026-10-11 Opus 5 → Sonnet 5, 기사 5건 시험: 파싱·수치 동일, 분량 소폭 짧음)


def run_article(name: str, article_path: str, output_root: Path = Path(".")) -> Path:
    out = output_root / name
    out.mkdir(parents=True, exist_ok=True)
    article = Path(article_path).read_text(encoding="utf-8")
    out_path = out / "레터.md"
    tag = f"[{name}]"

    print(f"{tag} letters 프롬프트 로드")
    guide = ddb_prompt.load_prompt("letters")

    print(f"{tag} 레터 생성 중...")
    # 목표 분량(2000~2800자)과 요약·용어 블록을 충분히 담되, 비정상적으로 긴
    # 응답의 토큰 비용을 제한한다. 공용 call_text는 thinking을 끄므로 Sonnet 5에서 6000이면 여유가 있다.
    output = call_text(
        guide,
        f"[입력 기사]\n{article}{build_numeric_guardrail(article)}{build_party_guardrail(article)}",
        model=MODEL,
        max_tokens=6000,
    )
    unsupported = unsupported_numeric_claims(output, article)
    if unsupported:
        raise ValueError(
            f"{tag} 레터에 취재 원문에 없는 고위험 수치가 있습니다: {', '.join(unsupported)}"
        )
    party_terms = unsupported_party_terms(output, article)
    if party_terms:
        raise ValueError(
            f"{tag} 레터에 취재 원문에 없는 여야 표현이 있습니다: {', '.join(party_terms)}"
        )
    output, rare = fix_hangul_typos(output)  # 남은 후보는 publishing._make_letter가 재생성으로 처리
    if rare:
        print(f"{tag} 오타 후보 음절: {''.join(rare)}")
    out_path.write_text(output, encoding="utf-8")

    print(f"{tag} 완료 — {out_path}")
    return out_path


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="기사 원문으로 레터 생성")
    parser.add_argument("name", help="출력 폴더명")
    parser.add_argument("article_path", help="기사 원문 텍스트 파일 경로")
    parser.add_argument("--output-root", default="output")
    args = parser.parse_args()
    run_article(args.name, args.article_path, Path(args.output_root))

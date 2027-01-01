"""레터 파이프라인 — 기사 1건 → 레터 텍스트.

Bedrock Claude를 1회 호출해 레터 텍스트 파일 하나를 만든다. S3 업로드와 CMS
반영은 범위 밖이다. 전용 inference profile `lens-letters-sonnet-5`(2026-10-11 전환, 이전 lens-letters-opus-5)를 사용해
다른 워크로드와 비용 추적이 섞이지 않게 한다. facts_extract.py는 별도로
sonnet-46 letters profile을 재사용한다.
"""
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent / "common"))
import ddb_prompt
import letter_revision
from bedrock_client import call_text
from claim_guard import CERTAINTY_GUARDRAIL, build_numeric_guardrail, build_party_guardrail, unsupported_numeric_claims, unsupported_party_terms
from content_rules import build_content_rules
from content_style import exaggeration_problems
from letter_editing import editing_note, normalize_letter, plan_letter
from letter_style import attribution_problems, editorial_problems, review_flags, style_problems
from letter_panels import planning_note
from letter_visuals import GUIDE, split_visuals
from text_utils import fix_hangul_typos

from bedrock_models import profile_arn  # noqa: E402
MODEL = profile_arn("letters_sonnet5")  # lens-letters-sonnet-5 (2026-10-11 Opus 5 → Sonnet 5, 기사 5건 시험: 파싱·수치 동일, 분량 소폭 짧음)

# 레터 시도 횟수(첫 시도 포함). 원문 밖 수치·여야 표현으로 떨어지면 반려 이유를 붙여 한 번 더 쓴다.
# 2026-12-03~07 발행 보류 259건 중 67건이 레터의 원문 밖 수치였다. 예전에는 한 번 떨어지면 기사 전체가 보류됐다.
LETTER_ATTEMPTS = 2


def letter_problems(output: str, article: str) -> list[str]:
    """발행을 막는 레터 문제 목록(예전과 같은 문구). 비어 있으면 통과."""
    problems: list[str] = []
    unsupported = unsupported_numeric_claims(output, article)
    if unsupported:
        problems.append(f"레터에 취재 원문에 없는 고위험 수치가 있습니다: {', '.join(unsupported)}")
    party_terms = unsupported_party_terms(output, article)
    if party_terms:
        problems.append(f"레터에 취재 원문에 없는 여야 표현이 있습니다: {', '.join(party_terms)}")
    return problems


def retry_note(feedback: str) -> str:
    quote_retry = ""
    if "원문 직접 인용과 불일치" in feedback:
        quote_retry = ("- 이번에는 제목과 본문에서 직접 인용을 생략하고 출처와 발언 주체를 명시한 간접화법으로 쓴다. "
                       "부인·추정·조건과 시점을 그대로 유지하고 모든 서술을 습니다체로 쓴다.\n")
    return (
        "\n\n---\n[직전 레터가 반려된 이유 — 아래만 고쳐 처음부터 다시 쓴다]\n" + feedback[:1000] + "\n" + quote_retry +
        "- 원문에 없는 수치로 걸린 숫자는 원문 표기 그대로 되돌리거나 문장에서 뺀다"
        "(조·억·만 단위를 소수로 합치기, 반올림, 원문에 없는 비율·합계·배수 계산 금지).\n"
        "- 여야 표현은 원문에 쓰인 표현만 쓴다.\n"
        "- 금지 표현·해요체·질문형 리드·투표 선택지·소제목 문제는 프롬프트의 문장 규칙과 금지 표현 목록대로 고친다."
    )


def check_draft(output: str, article: str, *, local_edit: bool = False) -> tuple[list[str], list[str]]:
    problems = letter_problems(output, article) + editorial_problems(output, article)
    style = style_problems(output) + attribution_problems(output, article) + exaggeration_problems(output, article)
    if local_edit and not problems:
        style.extend(letter_revision.extra_issues(output, article, style))
    return problems, style


def revise_once(output: str, article: str, revision: letter_revision.Revision) -> str | None:
    response = call_text(letter_revision.GUIDE, revision.message, model=MODEL, max_tokens=500)
    patched = letter_revision.apply_revision(output, revision, response)
    if not patched or any(check_draft(patched, article, local_edit=True)):
        return None
    return patched


def run_article(name: str, article_path: str, output_root: Path = Path("."), *,
                visual_out: list | None = None, use_plan: bool = False, local_edit: bool = False) -> Path:
    started = time.monotonic()
    out = output_root / name
    out.mkdir(parents=True, exist_ok=True)
    article = Path(article_path).read_text(encoding="utf-8")
    out_path = out / "레터.md"
    tag = f"[{name}]"

    print(f"{tag} letters 프롬프트 로드")
    guide = ddb_prompt.load_prompt("letters") + "\n" + GUIDE
    if visual_out is not None:
        from card_brief import CARD_GUIDE
        guide += CARD_GUIDE

    base_message = f"[입력 기사]\n{article}{build_numeric_guardrail(article)}{build_party_guardrail(article)}{CERTAINTY_GUARDRAIL}{build_content_rules()}{editing_note(article, use_plan=use_plan, local_edit=local_edit)}"
    base_message += planning_note(article)
    feedback: str | None = None
    for attempt in range(1, LETTER_ATTEMPTS + 1):
        print(f"{tag} 레터 생성 중..." + (f" (재작성 {attempt - 1}/{LETTER_ATTEMPTS - 1})" if feedback else ""))
        # 목표 분량(900~1300자)과 요약·용어 블록을 충분히 담되, 비정상적으로 긴
        # 응답의 토큰 비용을 제한한다. 공용 call_text는 thinking을 끄므로 Sonnet 5에서 6000이면 여유가 있다.
        output = call_text(guide, base_message + (retry_note(feedback) if feedback else ""), model=MODEL, max_tokens=6000)
        output, candidates = split_visuals(output)
        output = normalize_letter(output, article)
        problems, style = check_draft(output, article, local_edit=local_edit)
        if not problems and not style:
            break
        if local_edit and not problems and attempt < LETTER_ATTEMPTS:
            revision = letter_revision.prepare_revision(output, article, style)
            if revision:
                edited = revise_once(output, article, revision)
                if edited:
                    print(f"{tag} 부분 교정 통과 — {len(revision.spans)}곳")
                    output = edited
                else:
                    print(f"{tag} 부분 교정 미통과, 초안 유지(사람 확인 필요) — {' / '.join(style)}")
                break
        if attempt == LETTER_ATTEMPTS:
            if problems:
                raise ValueError(f"{tag} " + problems[0])  # 예전과 같은 문구(로그 집계가 이 문구를 쓴다)
            print(f"{tag} 문체 검수 미통과로 발행(사람 확인 필요) — {' / '.join(style)}")
            break
        print(f"{tag} 레터 반려 — {' / '.join(problems + style)}")
        feedback = "\n".join(problems + style)
    if local_edit:
        for first, second in letter_revision.overlap_locations(output, article):
            if first:
                print(f"{tag} 본문 {first}·{second}문단 표현 반복 후보(사람 확인 필요)")
    for flag in review_flags(output):
        print(f"{tag} {flag}")
    output, rare = fix_hangul_typos(output)  # 남은 후보는 publishing._make_letter가 재생성으로 처리
    if rare:
        print(f"{tag} 오타 후보 음절: {''.join(rare)}")
    out_path.write_text(output, encoding="utf-8")

    if visual_out is not None:
        visual_out[:] = candidates
    elapsed_ms = round((time.monotonic() - started) * 1000)
    print(f"{tag} 완료 — {out_path} · 소요 {elapsed_ms}ms")
    return out_path


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="기사 원문으로 레터 생성")
    parser.add_argument("name", help="출력 폴더명")
    parser.add_argument("article_path", help="기사 원문 텍스트 파일 경로")
    parser.add_argument("--output-root", default="output")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--plan-only", action="store_true", help="모델 호출 없이 편집 근거만 출력")
    mode.add_argument("--use-plan", action="store_true", help="비교 시험용 편집안을 적용해 생성")
    mode.add_argument("--local-edit", action="store_true", help="단일 문체 오류에 부분 교정 시험")
    args = parser.parse_args()
    if args.plan_only:
        import json
        plan = plan_letter(Path(args.article_path).read_text(encoding="utf-8"))
        data = {"topic": plan.topic, **{role: ref._asdict() for role, ref in
                zip(("summary", "lead", "body"), plan[1:])}} if plan else None
        print(json.dumps(data, ensure_ascii=False, indent=2))
        sys.exit(0)
    run_article(args.name, args.article_path, Path(args.output_root), use_plan=args.use_plan, local_edit=args.local_edit)

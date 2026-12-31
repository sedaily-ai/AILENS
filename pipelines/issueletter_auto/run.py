"""모아쓰기 레터 자동 발행 — EventBridge 가 하루 한 번 깨우는 Fargate 태스크의 진입점. 설계: docs/product/모아쓰기레터/자동발행_설계.md

흐름: 기사 수집 → 이슈 묶기(모델) → 묶음 검증(core) → 보관 기사 저장 → 초안 생성(모델) → 서버 저장·검증(최대 2회 수정 재생성)
      → 사실 대조(core: 수치, 묶음 밖 링크) → 에디터 지정(core) → 검수 요청 → 발행(서버가 구독자 발송까지 연결).
어느 단계든 막히면 발행하지 않고 사유를 남긴다. ISSUELETTER_AUTO=1 일 때만 발행하고, 아니면 초안 저장 후 멈춘다(드라이런).
"""
from __future__ import annotations

import json
import os
import sys
import traceback
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

KST = timezone(timedelta(hours=9))
_ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(_ROOT / "common"))
sys.path.insert(0, str(Path(__file__).parent))

import core  # noqa: E402

ATTEMPTS_PER_CLUSTER = int(os.environ.get("ISSUELETTER_ATTEMPTS", "1"))  # 묶음당 시도 횟수. 재시도는 토큰 낭비라 기본 한 번에 끝낸다(안 되면 그 묶음은 접는다)
MAX_CLUSTERS_TRIED = int(os.environ.get("ISSUELETTER_CLUSTERS", "1"))
from bedrock_models import profile_arn  # noqa: E402
from prepublish_check import raw_marks  # noqa: E402
LETTERS_PROFILE = os.environ.get("ISSUELETTER_MODEL") or profile_arn("letters_sonnet5")  # lens-letters-sonnet-5 (2026-10-11 Sonnet 4.6 → Sonnet 5: 입력 $2/출력 $10, 레터 본문 시험 통과)
MAX_PER_DAY = int(os.environ.get("ISSUELETTER_MAX_PER_DAY", "1"))
LOOKBACK_DAYS = int(os.environ.get("ISSUELETTER_LOOKBACK_DAYS", "7"))
WINDOW = (6, 18)  # 이 시각(KST) 사이에만 발행한다
API = os.environ.get("LENS_CMS_API_URL", "http://13.223.179.151")
PROMPT_TEMPLATE = Path(__file__).with_name("draft_prompt.txt")


def log(step: str, **kw: Any) -> None:
    print(json.dumps({"step": step, "at": datetime.now(KST).isoformat(timespec="seconds"), **kw}, ensure_ascii=False), flush=True)


# ── 외부 호출(테스트에서 바꿔 끼운다) ──────────────────────────────────────────────

def _token() -> str:
    import boto3
    return boto3.client("ssm", region_name="us-east-1").get_parameter(Name="/sedaily-mbti/admin/lens-cms-api-token", WithDecryption=True)["Parameter"]["Value"]


def api(method: str, path: str, body: Optional[dict] = None, public: bool = False) -> tuple[int, dict]:
    import requests
    headers = {"Content-Type": "application/json"}
    if not public:
        headers["X-Internal-Token"] = _token()
    r = requests.request(method, f"{API}{path}", json=body, headers=headers, timeout=(5, 60))
    try:
        return r.status_code, r.json()
    except ValueError:
        return r.status_code, {"detail": r.text[:300]}


def call_model(system: str, user: str, max_tokens: int = 16000) -> str:
    import bedrock_client
    return bedrock_client.call_text(system, user, model=LETTERS_PROFILE, max_tokens=max_tokens)


def fetch_recent_articles() -> List[Dict[str, Any]]:
    import discovery_loader
    return discovery_loader.fetch_recent(LOOKBACK_DAYS)


# ── 단계 ────────────────────────────────────────────────────────────────────────

def pick_clusters(articles: List[Dict[str, Any]], used_keys: List[str], recent_topics: Optional[List[str]] = None) -> List[Dict[str, Any]]:
    if os.environ.get("ISSUELETTER_PICK", "keyword") == "keyword":
        picked = core.keyword_clusters(articles, used_keys, recent_topics=recent_topics or [])
        log("clusters", mode="keyword", kept=len(picked), recent_topics=recent_topics or [],
            topics=[f"{c['keyword']}({c['n_articles']}건/{c['n_days']}일, 점수 {c['score']}, 최근 겹침 {c['recent_repeat']})" for c in picked])
        return picked
    by_key = {a["key"]: a for a in articles if a.get("key")}
    listing = "\n".join(f"{a['key']} | {a['title']}" for a in articles if a.get("key"))[:60000]
    system = (Path(__file__).with_name("cluster_prompt.md")).read_text(encoding="utf-8")
    from json_extract import extract_fenced_json_text, loads_lenient
    raw = None
    for _ in range(2):  # 모델이 JSON 앞에 설명을 붙이거나 형식이 깨지는 경우가 있어 한 번 더 시도한다
        raw_text = call_model(system + "\n\n설명 없이 JSON 배열만 출력하세요.", "기사 목록:\n" + listing, max_tokens=8000)
        body = extract_fenced_json_text(raw_text, opener="[") or raw_text[raw_text.find("["): raw_text.rfind("]") + 1]
        try:
            raw = loads_lenient(body)
            break
        except Exception:  # noqa: BLE001
            log("cluster_parse_failed", head=raw_text[:200])
    if raw is None:
        return []
    clusters = core.clean_clusters(raw, by_key, used_keys)
    clusters.sort(key=core.source_advice_score)  # 권유 표현이 적은 기사 묶음부터(같으면 기존 크기순 유지)
    log("clusters", raw=len(raw) if isinstance(raw, list) else 0, kept=len(clusters), topics=[c["topic"] for c in clusters])
    return clusters


def build_prompt(cluster: Dict[str, Any], editors: List[Dict[str, Any]], topics_text: str) -> str:
    tpl = PROMPT_TEMPLATE.read_text(encoding="utf-8")
    cand = "\n".join(f"- {a['title']} | {core.sedaily_url(a['key'])}" for a in cluster["articles"])
    bodies = "\n\n".join(f"[기사 {a['key']}] {a['title']} ({core.article_date_text(a) or '게재일 모름'})\n{(a.get('content') or '')[:6000]}" for a in cluster["articles"])
    eds = "\n".join(f"- {e['slug']}: {e['name']}, {e['role']}, 담당 분야: {'·'.join(e.get('topic_names') or [])}" for e in editors)
    return tpl.replace("{{TOPIC}}", cluster["topic"]).replace("{{CANDIDATES}}", cand).replace("{{BODIES}}", bodies).replace("{{EDITORS}}", eds).replace("{{SLUG_DATE}}", datetime.now(KST).strftime("%Y-%m-%d"))


def make_draft(prompt: str, feedback: str = "") -> Optional[Dict[str, Any]]:
    from json_extract import extract_json_object
    text = call_model(prompt + (f"\n\n[직전 시도가 거부된 사유 — 이것만 고쳐서 JSON 전체를 다시 출력]\n{feedback}" if feedback else ""), "위 지시대로 저장용 JSON 하나만 출력하세요.")
    _dump("raw", text)
    for candidate in (text, core.repair_json_quotes(text)):  # 첫 시도가 깨지면 문자열 속 곧은 따옴표를 고쳐 한 번 더
        try:
            obj = extract_json_object(candidate)
        except Exception:  # noqa: BLE001
            continue
        if isinstance(obj, dict):
            return obj
    return None


def _dump(kind: str, data: Any) -> None:
    """ISSUELETTER_DUMP_DIR 이 있으면 시도마다 원문·초안을 파일로 남긴다(로컬 점검용)."""
    d = os.environ.get("ISSUELETTER_DUMP_DIR")
    if not d:
        return
    Path(d).mkdir(parents=True, exist_ok=True)
    n = len(list(Path(d).glob(f"{kind}_*")))
    (Path(d) / f"{kind}_{n + 1}.txt").write_text(data if isinstance(data, str) else json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")


FACT_CHECK_SYSTEM = (
    "당신은 서울경제신문의 사실 확인 담당입니다. 아래 [기사]만을 근거로 [초안]의 문장을 대조하세요. "
    "고유명사(사람·기관·기업), 직함, 인용문, 날짜, 인과 주장이 [기사]에 근거가 있는지만 봅니다(문체·의견은 보지 않습니다). "
    "근거가 없거나 [기사]와 사실이 다른 것만 찾으세요. 단순 반올림(26만 8000가구를 27만 가구로), 표현 축약, 기사 내용의 일부 생략은 문제가 아닙니다. 문제를 찾지 못하면 목록에 넣지 마세요. 출력은 JSON 배열 하나만: [\"문제가 있는 초안 문장 그대로 + 이유\"]. 문제가 없으면 []."
)


def fact_check(draft: Dict[str, Any], cluster: Dict[str, Any]) -> List[str]:
    """별도 모델 호출로 초안의 고유명사·인용·인과를 기사 본문과 대조한다. 호출·해석이 실패하면 안전하게 '문제 있음'으로 본다(발행 보류)."""
    from json_extract import extract_fenced_json_text, loads_lenient
    articles = "\n\n".join(f"[기사 {a['key']}] {a['title']}\n{(a.get('content') or '')[:6000]}" for a in cluster["articles"])
    try:
        text = call_model(FACT_CHECK_SYSTEM, f"[기사]\n{articles}\n\n[초안]\n{core.draft_body_text(draft)}", max_tokens=3000)
        body = extract_fenced_json_text(text, opener="[") or text[text.find("["): text.rfind("]") + 1]
        out = loads_lenient(body)
    except Exception as e:  # noqa: BLE001
        log("fact_check_failed", error=f"{type(e).__name__}: {e}")
        return ["사실 대조 응답을 해석하지 못함(보류)"]
    return [str(x) for x in out] if isinstance(out, list) else ["사실 대조 응답 형식 오류(보류)"]


def _run_cluster(cluster: Dict[str, Any], result: Dict[str, Any], live: bool) -> Dict[str, Any]:
    c3, arch = api("POST", "/admin/issue-letters/archives", {"articles": [{"news_id": a["key"], "title": a["title"], "original_link": core.sedaily_url(a["key"]), "published_at": (a.get("date") or "")[:10], "content": (a.get("content") or "")[:300]} for a in cluster["articles"]]})
    if c3 != 200:
        return {**result, "stopped": f"보관 기사 저장 실패({c3})", "detail": arch.get("detail")}
    c4, ed = api("GET", "/api/v2/issue-letters/editors", public=True)
    editors = ed.get("editors", []) if c4 == 200 else []
    prompt = build_prompt(cluster, editors, "")
    # 게재일도 대조 원문에 넣는다: "지난달 29일"을 게재일 기준 "2026년 9월 29일"로 바꾼 연도·월이 지어낸 숫자로 잡히지 않게(피드백 03)
    sources_text = ([a.get("content") or "" for a in cluster["articles"]] + [a["title"] for a in cluster["articles"]]
                    + [core.article_date_text(a) for a in cluster["articles"]])
    feedback = ""
    for attempt in range(1, ATTEMPTS_PER_CLUSTER + 1):
        draft = make_draft(prompt, feedback)
        if not draft:
            feedback = "JSON 형식이 올바르지 않습니다. 코드블록 없이 JSON 객체 하나만 출력하세요."
            log("draft_unparsed", attempt=attempt)
            continue
        core.strip_key_line_prefix(draft)
        core.sanitize_draft(draft)
        core.fit_blocks(draft)
        n_dropped = core.drop_advice(draft) + core.drop_unsupported(draft, sources_text)
        if n_dropped:
            log("advice_sentences_dropped", n=n_dropped)
        bad = core.bad_header_fields(draft, sources_text)  # 제목·부제·요약·핵심 한 줄은 지울 수 없어 그 자리만 짧게 다시 쓴다
        if bad:
            ok = rewrite_fields(draft, cluster, bad)
            log("header_rewritten", ok=ok, fields=list(bad), reasons=list(bad.values())[:4])
            if not ok or core.bad_header_fields(draft, sources_text):
                feedback = "제목·요약·핵심 한 줄을 고치지 못했습니다"
                continue
        outside = core.restrict_to_cluster(draft, cluster["keys"])
        if outside:
            feedback = "묶음 밖 주소를 링크했습니다: " + ", ".join(outside)
            log("draft_outside_links", attempt=attempt, urls=outside)
            continue
        trimmed = core.trim_to_max(draft)
        if trimmed:
            log("paragraphs_trimmed", n=trimmed)
        too_long_short = core.length_problem(draft)
        if too_long_short:
            feedback = too_long_short
            log("draft_length", attempt=attempt, chars=core.body_chars(draft))
            continue
        unsupported = core.unsupported_numbers(draft, sources_text)
        if unsupported:
            feedback = ("기사 본문에 없는 수치가 있습니다(지어내지 말고 기사에 있는 수치만 쓰세요). 날짜는 기사 게재일을 기준으로만 바꾸고, 그 밖의 합계·증감률 같은 새 숫자를 계산하지 마세요. "
                        "기사 번호(숫자 ID)는 본문·블록에 쓰지 마세요: " + ", ".join(unsupported))
            log("draft_unsupported_numbers", attempt=attempt, numbers=unsupported)
            continue
        advice = core.advice_hits(draft)
        if advice:
            feedback = "투자·행동 권유로 읽힐 수 있는 표현이 있습니다. 해당 문장과 인용을 빼고 사실만 쓰세요: " + ", ".join(advice)
            log("draft_advice_terms", attempt=attempt, terms=advice)
            continue
        fact_problems = fact_check(draft, cluster)
        if fact_problems:
            unmatched = core.drop_flagged(draft, fact_problems)  # 지적된 문장은 코드가 뺀다(재생성 없이)
            log("fact_sentences_dropped", flagged=len(fact_problems), unmatched=len(unmatched), problems=fact_problems[:3])
            if unmatched:  # 본문에 없으면 제목·부제·요약·핵심 한 줄 쪽 지적일 수 있다: 그 자리만 다시 쓴다(사실 대조는 다시 하지 않는다)
                hdr = core.match_header_fields(draft, unmatched)
                ok = bool(hdr) and rewrite_fields(draft, cluster, hdr)
                log("header_rewritten_for_fact", ok=ok, fields=list(hdr), unmatched=len(unmatched))
                if not ok or core.bad_header_fields(draft, sources_text):
                    feedback = "기사 본문에서 확인되지 않는 내용이 있습니다: " + " / ".join(unmatched)[:1500]
                    continue
            too_long_short = core.length_problem(draft)
            if too_long_short:  # 문장을 뺀 뒤 분량이 모자라면 접는다
                feedback = too_long_short
                log("draft_length_after_drop", attempt=attempt, chars=core.body_chars(draft))
                continue
        attribution = core.other_attribution_problem(draft)
        if attribution:  # 문체 휴리스틱이라 거부 사유로 쓰지 않고 기록만 한다(한 번에 통과를 우선, 사실 대조가 근거 없는 귀속을 따로 거른다)
            log("draft_attribution_warning", attempt=attempt, detail=attribution[:160])
        pr = core.prune_topics(draft)  # 본문에 나오지 않은 태그는 코드가 뺀다. 남은 태그가 하나도 없을 때만 접는다
        if pr["dropped"]:
            log("topics_pruned", dropped=pr["dropped"])
        if not draft.get("topics"):
            feedback = "본문에 나온 주제 태그가 없습니다"
            continue
        slugs = core.pick_editors(draft.get("topics") or [], editors)
        if not slugs:
            return {**result, "stopped": "작성 에디터를 정할 수 없음(주제와 담당 분야가 겹치지 않음)", "draft_title": draft.get("title")}
        draft["editors"] = slugs
        c5, saved = api("POST", "/admin/issue-letters", {"data": draft, "actor": {"employee_no": "auto-writer", "role": "editor"}})
        if c5 not in (200, 201):
            feedback = f"서버 저장 규칙 위반: {saved.get('detail')}"
            log("draft_rejected_by_server", attempt=attempt, detail=str(saved.get("detail"))[:300])
            continue
        letter = saved.get("letter", saved)
        log("draft_saved", id=letter["id"], slug=letter.get("slug"), editors=slugs, attempt=attempt)
        texts = [draft.get("title"), draft.get("deck"), draft.get("editor_note"), *(draft.get("summary") or [])]
        for sec in draft.get("sections") or []:
            texts += [sec.get("heading"), sec.get("key_line")]
            # 링크가 낀 문단은 조각마다 따로 그려지므로 조각마다 본다.
            texts += [seg if isinstance(seg, str) else json.dumps(seg, ensure_ascii=False) for para in sec.get("paragraphs") or [] for seg in para]
        marks = [m for t in texts if t for m in raw_marks(t)]
        if marks:  # 알려 주기만 한다
            log("raw_marks_warning", id=letter["id"], detail=" / ".join(marks)[:300])
        if not live:
            return {**result, "stopped": "드라이런 — 초안만 저장", "letter_id": letter["id"], "slug": letter.get("slug")}
        c6, _ = api("POST", f"/admin/issue-letters/{letter['id']}/submit", {})
        c7, pub = api("POST", f"/admin/issue-letters/{letter['id']}/publish", {"actor": {"employee_no": "auto-publisher", "role": "admin"}})
        if c7 != 200:
            log("publish_rejected", detail=str(pub.get("detail"))[:300])
            return {**result, "stopped": f"발행 거부({c7})", "detail": pub.get("detail"), "letter_id": letter["id"]}
        return {**result, "published": 1, "letter_id": letter["id"], "slug": letter.get("slug"), "send": pub.get("send")}
    return {**result, "retry_next": True, "last_feedback": feedback}


REWRITE_SYSTEM = (
    "당신은 서울경제신문의 편집자입니다. 아래 [기사]에 있는 사실만으로 [문제 문장]을 고쳐 쓰세요. "
    "규칙: 수치는 [기사]에 적힌 표기 그대로(단위를 바꾸거나 합산·계산하지 말 것), 시점·말한 주체는 [기사]와 같게, 투자·행동 권유 금지, 해요체, "
    "원래 문장과 비슷한 길이와 역할(제목은 제목답게). 기사에 근거가 없으면 수치나 주장을 빼고 확인되는 사실만 쓰세요. "
    "출력은 JSON 객체 하나만: {\"id\": \"고친 문장\", ...} (모든 id 포함)."
)


def rewrite_fields(draft: Dict[str, Any], cluster: Dict[str, Any], bad: Dict[str, str]) -> bool:
    """지울 수 없는 자리(제목·부제·요약·핵심 한 줄·한마디)만 짧은 호출 한 번으로 다시 쓴다. 성공하면 draft 를 고치고 True."""
    from json_extract import extract_json_object
    fields = core.header_fields(draft)
    articles = "\n\n".join(f"[기사] {a['title']}\n{(a.get('content') or '')[:2500]}" for a in cluster["articles"])
    items = "\n".join(f"- id={fid} | 이유: {why} | 문장: {fields[fid]}" for fid, why in bad.items())
    try:
        out = extract_json_object(call_model(REWRITE_SYSTEM, f"{articles}\n\n[문제 문장]\n{items}", max_tokens=1500))
    except Exception as e:  # noqa: BLE001
        log("rewrite_fields_failed", error=f"{type(e).__name__}: {e}")
        return False
    if not isinstance(out, dict) or any(not isinstance(out.get(fid), str) or not out[fid].strip() for fid in bad):
        return False
    for fid in bad:
        core.set_header_field(draft, fid, core._clean_text(out[fid].strip()))
    return True


def run(dry_run: Optional[bool] = None) -> Dict[str, Any]:
    now = datetime.now(KST)
    live = os.environ.get("ISSUELETTER_AUTO") == "1" if dry_run is None else not dry_run
    result: Dict[str, Any] = {"live": live, "published": 0}
    if live and not (WINDOW[0] <= now.hour < WINDOW[1]):
        return {**result, "stopped": f"발행 시각 창({WINDOW[0]}~{WINDOW[1]}시) 밖"}
    code, existing = api("GET", "/admin/issue-letters?limit=200")
    letters = existing.get("letters", []) if code == 200 else []
    today = now.strftime("%Y-%m-%d")
    if sum(1 for l in letters if str(l.get("published_at") or "").startswith(today) and l.get("status") == "published") >= MAX_PER_DAY:
        return {**result, "stopped": "오늘 발행 상한 도달"}
    used: List[str] = []
    details: List[Dict[str, Any]] = []
    for l in letters:
        c2, d = api("GET", f"/admin/issue-letters/{l['id']}")
        full = d.get("letter", d) if isinstance(d, dict) else {}
        details.append({"status": l.get("status"), "published_at": l.get("published_at"), "topics": full.get("topics") or l.get("topics") or []})
        for s in (full.get("sources") or []):
            k = core.article_key_of(str(s.get("url") or ""))
            if k:
                used.append(k)
    recent_topics = core.recent_letter_topics(details)  # 최근 레터와 같은 주제는 감점해 분야가 한쪽으로 몰리지 않게 한다
    articles = fetch_recent_articles()
    log("articles", n=len(articles))
    clusters = pick_clusters(articles, used, recent_topics)
    c4, ed = api("GET", "/api/v2/issue-letters/editors", public=True)
    editor_list = ed.get("editors", []) if c4 == 200 else []
    if editor_list:  # 담당 에디터를 정할 수 없는 소재는 초안을 쓰기 전에 거른다(토큰 낭비 방지)
        covered = [c for c in clusters if core.editor_covered(c, editor_list)]
        log("clusters_editor_filter", before=len(clusters), after=len(covered), dropped=[c.get("keyword") or c.get("topic") for c in clusters if c not in covered])
        clusters = covered
    if not clusters:
        return {**result, "stopped": "이슈 묶음 없음(담당 에디터 분야와 겹치는 소재 없음 포함)"}
    last: Dict[str, Any] = {}
    for cluster in clusters[:MAX_CLUSTERS_TRIED]:
        out = _run_cluster(cluster, result, live)
        if not out.get("retry_next"):
            return out
        last = out
        log("cluster_exhausted", topic=cluster["topic"], feedback=str(out.get("last_feedback"))[:200])
    return {**result, "stopped": f"초안 생성이 {MAX_CLUSTERS_TRIED}개 묶음에서 모두 검증을 통과하지 못함", "last_feedback": last.get("last_feedback")}


if __name__ == "__main__":
    try:
        out = run()
        log("done", **out)
        sys.exit(0 if "published" in out else 1)
    except Exception:  # noqa: BLE001
        traceback.print_exc()
        sys.exit(2)

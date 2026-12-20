#!/usr/bin/env python3
"""이미 발행된 글의 레터·제목을 v17 기준선(운영 DB letters/published + 제목 v3)으로 다시 뽑는다(2026-12-20).

regen_letters.py(2026-10-06)는 v16 사본을 강제로 끼우고 옛 제목을 유지한다. 이 스크립트는
- 레터: 운영 DB 프롬프트(ddb_prompt) 그대로 — letters/pipeline.run_article(문체 검수·재작성 포함)
- 제목: headline.generate(v3, 습니다체 평서문). 정치 소재·후보 전멸이면 옛 제목 유지
- 저장: 글 제목(headline)과 레터 슬라이스(question·paragraphs·bullets·keywords), 팟캐스트·영상 탭 제목(question)만.
  웹툰·음성·영상 파일과 slug(주소)는 건드리지 않는다.

사용(pipelines/ 에서, boto3 ≥ 1.43.101):
  python3 scripts/regen_letters_v17.py <source_url> [...]           # 드라이런: 생성만, regen_v17_dryrun/에 저장
  python3 scripts/regen_letters_v17.py --apply <source_url> [...]   # 드라이런 결과를 그대로 저장(다시 생성하지 않음)

안전장치: 드라이런 확인본이 없으면 --apply 는 저장하지 않는다. 저장 전 글 전체를 repair_backup/ 에 JSON으로 보관.
저장 뒤 재조회로 웹툰 슬라이스·다른 필드가 그대로인지 확인한다.
"""
import json
import re
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent  # pipelines/
for p in (ROOT / "common", ROOT):
    sys.path.insert(0, str(p))

import requests  # noqa: E402

import lens_cms_client as cms  # noqa: E402
import publishing as pu  # noqa: E402
from letter_style import style_problems  # noqa: E402

APPLY = "--apply" in sys.argv
BACKUP_DIR = HERE / "repair_backup"
DRYRUN_DIR = HERE / "regen_v17_dryrun"


def _admin(method: str, path: str, body=None):
    res = requests.request(method, f"{cms.LENS_CMS_API_URL}{path}", json=body, headers=cms._headers(), timeout=(5, 60))
    res.raise_for_status()
    return res.json()


def _lens(body_inline: dict, label: str) -> dict | None:
    return next((l for l in body_inline.get("lenses") or [] if l.get("label") == label), None)


def _kst_ymd(ts: str) -> str:
    from datetime import datetime, timedelta, timezone

    dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone(timedelta(hours=9))).strftime("%Y%m%d")


def _load_article(source_url: str, dates: list[str]) -> dict:
    """원문 — 발행 파이프라인과 같은 daily-xml. 신문은 전날 저녁 게재라 발행일·전날 파일을 함께 본다."""
    discovery = pu.load_module("regen17_discovery", ROOT / "discovery" / "pipeline.py")
    key = re.search(r"/article/(\d+)", source_url).group(1)
    for d in dates:
        for a in discovery.fetch_articles(d):
            if str(a.get("key")) == key:
                return a
    raise RuntimeError(f"원문 {key}를 daily-xml({', '.join(dates)})에서 못 찾음")


def _generate(article: dict, today: str) -> dict:
    from facts_extract import extract_facts  # noqa: lazy
    import headline  # noqa: lazy

    letters_mod = pu.load_module("regen17_letters", ROOT / "letters" / "pipeline.py")
    out_dir = Path(tempfile.mkdtemp(prefix="regen17_"))
    facts = extract_facts(article["content"], today)
    path = out_dir / f"{article['key']}_article.txt"
    path.write_text(article["content"] + (f"\n\n---\n[공용 팩트시트]\n{facts}" if facts else ""), encoding="utf-8")
    raw = letters_mod.run_article(article["key"], str(path), out_dir).read_text(encoding="utf-8")
    paragraphs = pu.parse_letters(raw)
    picked = headline.generate(article["title"], article.get("sub_title") or "", "\n".join(paragraphs), article.get("top_category") or "")
    return {
        "raw": raw,
        "paragraphs": paragraphs,
        "bullets": pu.parse_letter_summary_bullets(raw),
        "terms": pu.parse_letter_terms(raw),
        "title": picked["title"] if picked else None,
        "style_problems": style_problems(raw),
    }


def main():
    urls = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not urls:
        sys.exit("source_url을 하나 이상 넘겨 주세요.")
    BACKUP_DIR.mkdir(exist_ok=True)
    DRYRUN_DIR.mkdir(exist_ok=True)
    print(f"mode={'APPLY' if APPLY else 'DRY-RUN'} | 대상 {len(urls)}건")
    for su in urls:
        try:
            found = cms.find_by_source_url(su)
            if not found:
                print(f"SKIP 글 없음 {su}")
                continue
            admin_id = found.get("admin_post_id") or found["id"]
            cur = _admin("GET", f"/admin/posts/{admin_id}")["post"]
            body = cur["body_inline"]
            old_title = cur.get("headline") or cur.get("title") or (_lens(body, "레터") or {}).get("question") or ""
            key = re.search(r"/article/(\d+)", su).group(1)
            dry_file = DRYRUN_DIR / f"dry_{key}.json"

            if APPLY:
                if not dry_file.exists():
                    print(f"SKIP 드라이런 확인본 없음 — 먼저 드라이런 {su}")
                    continue
                gen = json.loads(dry_file.read_text(encoding="utf-8"))
                if len(gen["paragraphs"]) < pu.MIN_LETTER_PARAGRAPHS:
                    print(f"SKIP 문단 {len(gen['paragraphs'])}개 — 저장 안 함 {su}")
                    continue
                new_title = gen["title"] or old_title
                json.dump(cur, open(BACKUP_DIR / f"backup_v17_{admin_id}.json", "w"), ensure_ascii=False, indent=1)
                new_body = json.loads(json.dumps(body))
                lt = _lens(new_body, "레터")
                lt["question"] = new_title
                lt["paragraphs"] = gen["paragraphs"]
                lt["bullets"] = gen["bullets"]
                if gen["terms"]:
                    lt["keywords"] = gen["terms"]
                for label in ("팟캐스트", "영상"):  # 발행 때 레터 제목을 그대로 쓰던 칸
                    l = _lens(new_body, label)
                    if l is not None and l.get("question") == (_lens(body, "레터") or {}).get("question"):
                        l["question"] = new_title
                _admin("PUT", f"/admin/posts/{admin_id}", {"channels": ["lens"], "headline": new_title, "body_inline": new_body})
                after_post = _admin("GET", f"/admin/posts/{admin_id}")["post"]
                after = after_post["body_inline"]
                webtoon_same = _lens(body, "웹툰") == _lens(after, "웹툰")
                rest_same = {k: v for k, v in body.items() if k != "lenses"} == {k: v for k, v in after.items() if k != "lenses"}
                slug_same = after_post.get("slug") == cur.get("slug")
                ok = (_lens(after, "레터") or {}).get("paragraphs") == gen["paragraphs"] and webtoon_same and rest_same and slug_same
                print(f"{'OK  ' if ok else 'WARN'} {su}\n   제목: {old_title} → {new_title}\n   웹툰 동일={webtoon_same} 나머지 동일={rest_same} 주소 동일={slug_same}")
                continue

            date = _kst_ymd(cur["published_at"]) if cur.get("published_at") else (cur.get("publish_date") or "").replace("-", "")
            from datetime import datetime, timedelta

            prev = (datetime.strptime(date, "%Y%m%d") - timedelta(days=1)).strftime("%Y%m%d")
            article = _load_article(su, [prev, date])
            print(f"대상 {su} | 발행일 {date} | 원문 {article['title']}")
            gen = _generate(article, date)
            gen["old_title"] = old_title
            gen["old_paragraphs"] = (_lens(body, "레터") or {}).get("paragraphs")
            dry_file.write_text(json.dumps(gen, ensure_ascii=False, indent=1), encoding="utf-8")
            print(f"DRY  {len(gen['paragraphs'])}문단 | 검수 {gen['style_problems'] or '0건'}\n   제목: {old_title} → {gen['title'] or '(옛 제목 유지)'}")
        except Exception as e:  # noqa: BLE001
            print(f"FAIL {su}: {type(e).__name__}: {e}")


if __name__ == "__main__":
    main()

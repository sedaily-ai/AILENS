#!/usr/bin/env python3
"""웹툰·영상 없이 발행된 글(생성 실패 후 그대로 발행)에 빠진 포맷만 다시 만들어 채운다.

원문 기사를 다시 찾아 빠진 포맷(웹툰·영상)만 생성·업로드하고, 글의 나머지(레터·팟캐스트 등)는 건드리지 않는다.

사용(pipelines/ 에서):
  python3 scripts/repair_missing_formats.py <source_url>                     # 어떤 포맷이 빠졌는지만 확인(생성·저장 없음)
  python3 scripts/repair_missing_formats.py --apply <source_url>             # 빠진 웹툰·영상을 생성해 저장
  python3 scripts/repair_missing_formats.py --apply --only webtoon <url>     # 웹툰만 (또는 --only video)
  python3 scripts/repair_missing_formats.py --apply --only video --redo <url>     # 기존 영상만 재생성
  python3 scripts/repair_missing_formats.py --apply --only webtoon --redo <url>   # 이미 있는 웹툰도 현재 프로덕션 설정(프롬프트·말풍선 스타일)으로 다시 만든다

안전장치:
  - 빠진 포맷만 생성(이미 있으면 건너뜀). 펭귄 웹툰은 8컷 모두 성공해야 저장.
  - 저장 전 글 전체를 backup 폴더에 JSON으로 보관, 저장 후 재조회해 다른 포맷·나머지 필드가 그대로인지 검증.
비용: 웹툰은 이미지 모델 8회 호출, 영상은 TTS+렌더링 — 포맷당 한 번씩만 생성한다.
"""
import hashlib
import json
import re
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent  # pipelines/
for p in (ROOT / "video", ROOT / "common", ROOT):
    sys.path.insert(0, str(p))

import requests  # noqa: E402

import lens_cms_client as cms  # noqa: E402
import publishing as pu  # noqa: E402
from penguin_episode import episode_images
from media_duration import measured_duration

APPLY = "--apply" in sys.argv
ONLY = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
REDO = "--redo" in sys.argv  # 웹툰이 이미 있어도 현재 설정으로 다시 만든다
BACKUP_DIR = HERE / "repair_backup"
LOG = "mustknow-auto"  # 원래 파이프라인과 같은 S3 경로 접두어


def _lens(body: dict, label: str) -> dict:
    return next(l for l in body["lenses"] if l.get("label") == label)


def _admin(method: str, path: str, body=None):
    res = requests.request(method, f"{cms.LENS_CMS_API_URL}{path}", json=body, headers=cms._headers(), timeout=(5, 60))
    res.raise_for_status()
    return res.json()


def _load_article(source_url: str, date_yyyymmdd: str) -> dict:
    """게재일과 직전 3일 XML에서 기사 번호를 찾는다.

    지면 발행일은 기사 게재일 다음 날인 경우가 많아 post.publish_date 하루만 보면
    오전 지면 기사 원문을 놓친다(frontpage_auto·prism_auto와 같은 범위로 조회).
    """
    from datetime import datetime, timedelta

    discovery = pu.load_module("repair_discovery", ROOT / "discovery" / "pipeline.py")
    key = re.search(r"/article/(\d+)", source_url).group(1)
    base = datetime.strptime(date_yyyymmdd, "%Y%m%d")
    checked = []
    for back in range(0, 4):
        day = (base - timedelta(days=back)).strftime("%Y%m%d")
        checked.append(day)
        for a in discovery.fetch_articles(day):
            if str(a.get("key")) == key:
                return a
    raise RuntimeError(f"원문 후보에서 {key}를 못 찾음({', '.join(checked)})")


def _article_file(article: dict, out_dir: Path) -> Path:
    from facts_extract import extract_facts  # noqa: lazy

    facts = extract_facts(article["content"], article.get("date", ""))
    text = pu.compose_article_text(article, facts)  # 운영 발행과 같은 입력(원문 제목·부제 + 본문 + 팩트시트)
    path = out_dir / f"{article['key']}_article.txt"
    path.write_text(text, encoding="utf-8")
    return path


def _make_webtoon(article: dict, article_path: Path, out_dir: Path, upload) -> dict | None:
    """pipelines/common/publishing.publish_article()의 웹툰 단계와 같은 처리. 성공 시 lens 슬라이스 값 반환."""
    from PIL import Image

    mod = pu.load_module("repair_webtoon", ROOT / "webtoon" / "pipeline.py")
    name = article["key"]
    script = pu.run_webtoon_with_retry(mod, name, article_path, out_dir, log_prefix=LOG)
    folder = out_dir / name
    paths = [folder / f"컷{n}.png" for n in range(1, 9)]
    if not script.get("penguin_source") or not all(path.is_file() for path in paths):
        raise ValueError("검증된 펭귄 각본과 8컷 필요")
    urls = []
    for n, path in enumerate(paths, 1):
        webp = path.with_suffix(".webp")
        with Image.open(path) as image:
            image.convert("RGB").save(webp, "WEBP", quality=90, method=6)
        urls.append(_upload_version(upload, webp, f"media/{LOG}/{name}-webtoon-cut{n:03d}"))
    images = episode_images(script, urls)
    return {"images": images, "bullets": [im["caption"] for im in images], "question": script["core_question"]}


def _upload_version(upload, path, stem):
    with path.open("rb") as stream:
        digest = hashlib.sha256()
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return upload(path, f"{stem}-{digest.hexdigest()[:16]}{path.suffix}")


def _make_video(article, article_path, out_dir, upload, date, webtoon):
    name = article["key"]
    folder = out_dir / name
    video = None
    if pu.VIDEO_MODE == "webtoon":
        from published_episode import restore
        script_path = folder / "1_script.json"
        try:
            script = (json.loads(script_path.read_text(encoding="utf-8")) if script_path.exists()
                      else restore(webtoon, article["content"], folder))
            video = pu.episode_video(name, article, date, script, out_dir, LOG)
        except (ValueError, KeyError, OSError, TypeError) as exc:
            print(f"   웹툰 자료 복원 실패({type(exc).__name__}) — 뉴스 영상으로 전환")
    # 각본이 렌더 전 스키마 검증(예: 빈 자막 text)에 걸리는 경우가 있어 각본부터 최대 3번 재시도한다.
    for attempt in range(1, 4):
        if video:
            break
        video = pu.generate_video(
            name, article_path, out_dir, photo_url=article.get("photo_url"),
            photo_caption=article.get("photo_caption"), log_prefix=LOG,
        )
        if not video:
            print(f"   영상 생성 실패 — 재시도 {attempt}/3")
    if not video:
        print("   영상 생성 3번 모두 실패 — 저장 안 함")
        return None
    video_url = _upload_version(upload, video["mp4_path"], f"media/video/{LOG}/{name}-video")
    thumb_url = _upload_version(upload, video["thumb_path"], f"media/video/{LOG}/{name}-thumb") if video["thumb_path"] else None
    script_path = out_dir / name / "script.json"
    transcript = None
    if script_path.exists():
        data = json.loads(script_path.read_text(encoding="utf-8"))
        transcript = "\n\n".join(c["narration"] for c in data.get("cuts", []) if c.get("narration")) or None
    return {"video_url": video_url, "thumbnail_url": thumb_url, "transcript": transcript,
            "duration_seconds": measured_duration(video["mp4_path"])}


def _kst_ymd(ts: str) -> str:
    """발행 시각(ISO, UTC일 수 있음)을 KST 날짜(YYYYMMDD)로 변환한다. daily-xml은 KST 게재일 기준이라
    UTC 날짜를 쓰면 00~09시 KST 발행분의 원문을 못 찾는다."""
    from datetime import datetime, timedelta, timezone

    dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone(timedelta(hours=9))).strftime("%Y%m%d")


def main():
    urls = [a for a in sys.argv[1:] if a.startswith("http")]
    if not urls:
        sys.exit("source_url을 하나 이상 넘겨 주세요.")
    BACKUP_DIR.mkdir(exist_ok=True)
    import boto3  # noqa: lazy

    from config import CMS_MEDIA_BUCKET  # noqa: lazy
    from s3_utils import upload_media  # noqa: lazy

    s3 = boto3.Session(region_name="us-east-1").client("s3")

    def upload(local: Path, key: str) -> str:
        return upload_media(s3, local, key, CMS_MEDIA_BUCKET)

    print(f"mode={'APPLY' if APPLY else 'CHECK'} only={ONLY} | 대상 {len(urls)}건")
    for su in urls:
        try:
            found = cms.find_by_source_url(su)
            if not found:
                print(f"SKIP 글 없음 {su}")
                continue
            admin_id = found.get("admin_post_id") or found["id"]
            cur = _admin("GET", f"/admin/posts/{admin_id}")["post"]
            body = cur["body_inline"]
            wt, vd = _lens(body, "웹툰"), _lens(body, "영상")
            need_wt = (REDO or not (wt.get("images") or [])) and ONLY in (None, "webtoon")
            need_vd = ((REDO and ONLY == "video") or not vd.get("video_url")) and ONLY in (None, "video")
            print(f"대상 {su} | 웹툰 {'없음' if need_wt else '있음/제외'} | 영상 {'없음' if need_vd else '있음/제외'}")
            if not (need_wt or need_vd):
                continue
            if not APPLY:
                continue
            date = _kst_ymd(cur.get("published_at")) if cur.get("published_at") else (cur.get("publish_date") or "").replace("-", "")
            article = _load_article(su, date)
            out_dir = Path(tempfile.mkdtemp(prefix="repair_formats_"))
            article_path = _article_file(article, out_dir)
            new_wt = _make_webtoon(article, article_path, out_dir, upload) if need_wt else None
            new_vd = _make_video(article, article_path, out_dir, upload, date, new_wt or wt) if need_vd else None
            if not (new_wt or new_vd):
                print(f"FAIL 생성 결과 없음 — 저장 안 함 {su}")
                continue
            latest = _admin("GET", f"/admin/posts/{admin_id}")["post"]
            if latest["body_inline"] != body:
                raise RuntimeError("생성 중 본문 변경 — 저장 중단")
            with tempfile.NamedTemporaryFile(mode="w", dir=BACKUP_DIR, prefix=f"backup_{admin_id}_",
                                             suffix=".json", encoding="utf-8", delete=False) as backup:
                json.dump(latest, backup, ensure_ascii=False, indent=1)
            new_body = json.loads(json.dumps(body))
            payload = {"channels": ["lens"]}
            if new_wt:
                t = _lens(new_body, "웹툰")
                t["images"], t["bullets"] = new_wt["images"], new_wt["bullets"]  # 카드가 있으면 images가 bullets보다 한 장 많다
                if new_wt.get("question"):
                    t["question"] = new_wt["question"]
                t["pending"] = False
                payload["cover_image_url"] = new_wt["images"][0]["url"]
            if new_vd:
                t = _lens(new_body, "영상")
                t.update(new_vd)
                t["pending"] = False
                new_body["needs_video"] = False
            payload["body_inline"] = new_body
            _admin("PUT", f"/admin/posts/{admin_id}", payload)
            after = _admin("GET", f"/admin/posts/{admin_id}")["post"]["body_inline"]
            keep = ["레터", "팟캐스트"] + ([] if new_wt else ["웹툰"]) + ([] if new_vd else ["영상"])
            same_kept = [_lens(body, l) for l in keep] == [_lens(after, l) for l in keep]
            got_wt = (len(_lens(after, "웹툰").get("images") or []) if new_wt else None)
            got_vd = (bool(_lens(after, "영상").get("video_url")) if new_vd else None)
            if not same_kept or (new_vd and _lens(after, "영상").get("video_url") != new_vd["video_url"]):
                raise RuntimeError(f"저장 후 검증 실패 — 원본 {backup.name}")
            print(f"OK   {su} | 웹툰 컷 {got_wt} | 영상 {got_vd} | 레터·팟캐스트 동일={same_kept}")
        except Exception as e:  # noqa: BLE001
            import traceback

            print(f"FAIL {su}: {type(e).__name__}: {e}\n{traceback.format_exc()[-600:]}")


if __name__ == "__main__":
    main()

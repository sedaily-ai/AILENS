#!/usr/bin/env python3
"""그날 PRISM 영상의 썸네일을 다시 만들어 지정한다 (2026-12-01).

12/1 유튜브 API 할당량이 업로드 도중 다 차서 썸네일 지정(thumbnails.set)이 모두 403으로 실패했고, 영상은 유튜브가 고른 기본 화면으로 올라갔다.
썸네일 파일은 제작 태스크의 임시 폴더에만 있어서 사라졌지만, 문구와 사진 주소는 media/prism-thumb/<날짜>/<job_id>.json 에 남아 있다.
그 기록으로 같은 규칙(prism_thumbnail.render)으로 다시 그려 지정한다. 지정이 끝난 편(status.thumbnail == "set")은 건너뛴다.

  AWS_PROFILE=yeonggwang python3 scripts/prism_thumbnails_reapply.py --date 20261201 --dry-run --out <폴더>   # 그리기만, 지정 안 함
  AWS_PROFILE=yeonggwang python3 scripts/prism_thumbnails_reapply.py --date 20261201                          # 지정

할당량: 썸네일 지정은 영상당 50. 가로·쇼츠 합쳐 21개면 1,050. 할당량이 다 차면(quota) 멈추고, 다음에 실행하면 이어서 한다.
"""
import argparse
import datetime as dt
import io
import json
import sys
import tempfile
from pathlib import Path

import boto3
from PIL import Image

_PIPE = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(_PIPE / "video"), str(_PIPE / "common")]
import prism_thumbnail as pt  # noqa: E402
import youtube_upload  # noqa: E402
from config import CMS_MEDIA_BUCKET  # noqa: E402


def _video_id(url: str) -> str:
    return (url or "").rstrip("/").rsplit("=", 1)[-1].rsplit("/", 1)[-1]


def _render(rec: dict) -> tuple[bytes, bytes]:
    """기록(문구·사진 주소·사진 설명) → (가로 jpg, 세로 jpg). make()와 같은 사진 준비(글자 쪽 잘라 내기·글자 흐리기)."""
    raw = pt._download(rec["photo_url"])
    pick = pt._prepare({"raw": raw, "caption": rec.get("caption", "")})
    im = Image.open(io.BytesIO(pick["raw"])).convert("RGB")
    prot = pt.detect(im)
    if pick["heavy"]:
        im = pt._soften_text(im, pick.get("text") or [])
    hook = {k: rec.get(k, "") for k in ("kicker", "headline", "tag")}
    return pt.render(im, prot, hook, 1280, 720, False), pt.render(im, prot, hook, 1080, 1920, True)


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--date", default=dt.date.today().strftime("%Y%m%d"))
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("--out", default="", help="--dry-run일 때 그린 파일을 저장할 폴더")
    args = p.parse_args()
    s3 = boto3.client("s3", region_name="us-east-1")
    read = lambda k: json.loads(s3.get_object(Bucket=CMS_MEDIA_BUCKET, Key=k)["Body"].read())  # noqa: E731
    manifest = read(f"media/prism-auto/{args.date}.json")
    creds = None if args.dry_run else youtube_upload.load_credentials()
    done = 0
    for it in manifest["items"]:
        try:
            rec = read(f"media/prism-thumb/{args.date}/{it['job_id']}.json")
        except Exception:  # noqa: BLE001
            print(f"{it['type']}: 썸네일 기록 없음 — 건너뜀")
            continue
        skey = f"media/prism-batch/{it['batch_id']}/{it['item_id']}.status.json"
        st = read(skey)
        need_h = st.get("youtube_url") and st.get("thumbnail") != "set"
        need_v = st.get("youtube_shorts_url") and st.get("shorts_thumbnail") != "set" and not str(st.get("shorts_thumbnail_late", "")).startswith("set")
        if not (need_h or need_v):
            print(f"{it['type']}: 이미 지정됨")
            continue
        h, v = _render(rec)
        if args.dry_run:
            out = Path(args.out or ".")
            out.mkdir(parents=True, exist_ok=True)
            (out / f"{it['item_id']}_{it['type']}_h.jpg").write_bytes(h)
            (out / f"{it['item_id']}_{it['type']}_v.jpg").write_bytes(v)
            print(f"{it['type']}: 그림 저장 {rec.get('kicker')} / {rec.get('headline')}")
            continue
        for need, data, url_key, flag, vid_url in ((need_h, h, "thumbnail", "thumbnail", st.get("youtube_url")),
                                                   (need_v, v, "shorts_thumbnail", "shorts_thumbnail", st.get("youtube_shorts_url"))):
            if not need:
                continue
            path = Path(tempfile.mkdtemp()) / f"{it['item_id']}_{url_key}.jpg"  # 지정 직후 지움
            path.write_bytes(data)
            try:
                youtube_upload.set_thumbnail(_video_id(vid_url), path, creds)
                st[flag] = "set"
                st.pop(f"{flag}_error", None)
                done += 1
                print(f"{it['type']}: {url_key} 지정")
            except Exception as e:  # noqa: BLE001
                print(f"{it['type']}: {url_key} 실패: {str(e)[:160]}")
                if "quota" in str(e).lower():
                    s3.put_object(Bucket=CMS_MEDIA_BUCKET, Key=skey, ContentType="application/json", Body=json.dumps(st, ensure_ascii=False).encode())
                    raise SystemExit(f"할당량을 다 씀 — 지정 {done}개. 한도가 풀린 뒤 다시 실행하면 이어서 한다.")
            finally:
                path.unlink(missing_ok=True)
                path.parent.rmdir()
        s3.put_object(Bucket=CMS_MEDIA_BUCKET, Key=skey, ContentType="application/json", Body=json.dumps(st, ensure_ascii=False).encode())
    print(("(dry-run) " if args.dry_run else "") + f"지정 {done}개")


if __name__ == "__main__":
    main()

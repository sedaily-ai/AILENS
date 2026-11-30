#!/usr/bin/env python3
"""PRISM 유형별 유튜브 재생목록 만들기·기존 영상 채우기(2026-11-30).

먼저 prism_youtube_auth.py로 재생목록 권한(youtube.force-ssl)까지 동의받아 시크릿을 바꿔 둔다.

  # 1) SG1~SG8 재생목록을 만들고 ID를 시크릿 ai-labs/prism-youtube 의 "playlists"에 더한다(이미 있는 유형은 건너뜀)
  AWS_PROFILE=yeonggwang python3 scripts/prism_youtube_playlists.py --create
  # 2) 지금까지 올린 가로 영상을 유형별 재생목록에 넣고, 이미 들어간 쇼츠는 뺀다 — 먼저 --dry-run으로 수를 확인
  AWS_PROFILE=yeonggwang python3 scripts/prism_youtube_playlists.py --backfill --dry-run
  AWS_PROFILE=yeonggwang python3 scripts/prism_youtube_playlists.py --backfill

기존 영상 목록은 media/prism-batch/*/*.status.json 의 youtube_url(가로)·youtube_shorts_url(쇼츠, 넣지 않음)에서 읽는다.
재생목록에 이미 든 영상은 넣지 않는다. 할당량: 재생목록 만들기·영상 넣기 각 50(하루 기본 10,000).
"""
import argparse
import json
import re
import sys
from pathlib import Path

import boto3

sys.path[:0] = [str(Path(__file__).resolve().parent.parent / "video"), str(Path(__file__).resolve().parent.parent / "common")]
import youtube_upload  # noqa: E402
from config import CMS_MEDIA_BUCKET  # noqa: E402
from prism_batch import GROUPS  # noqa: E402

TYPES = [f"SG{n}" for n in range(1, 9)] + [f"PG{n}" for n in range(1, 5)]  # SG 8개 유형 + 지면 4개(영광님 지정, 11/30)


def _save_playlists(sm, creds: dict, playlists: dict) -> None:
    secret = json.loads(sm.get_secret_value(SecretId=youtube_upload.SECRET_ID)["SecretString"])
    secret["playlists"] = {**(secret.get("playlists") or {}), **playlists}
    sm.put_secret_value(SecretId=youtube_upload.SECRET_ID, SecretString=json.dumps(secret, ensure_ascii=False))
    creds["playlists"] = secret["playlists"]


def _key(title: str) -> str:
    return re.sub(r"s$", "", re.sub(r"[^a-z&]", "", title.lower()))  # "CEOs"="CEO", "Early Career"="Early Careers"


def _channel_playlists(creds: dict) -> dict[str, str]:
    """채널에 이미 있는 재생목록 {이름 키: ID}. 11/30 채널에 유형 이름 재생목록이 이미 있었다(손으로 만든 것)."""
    out, page = {}, ""
    while True:
        res = youtube_upload._api("GET", "playlists?part=snippet&mine=true&maxResults=50"
                                  + (f"&pageToken={page}" if page else ""), creds)
        out.update({_key(p["snippet"]["title"]): p["id"] for p in res.get("items", [])})
        page = res.get("nextPageToken", "")
        if not page:
            return out


def create(creds: dict, sm) -> None:
    """유형마다 채널에 같은 이름 재생목록이 있으면 그것을 쓰고, 없으면 만든다."""
    made = {}
    existing = _channel_playlists(creds)
    for t in TYPES:
        if youtube_upload.playlist_for(t, creds):
            print(f"{t} 이미 연결됨: {youtube_upload.playlist_for(t, creds)}")
            continue
        if _key(GROUPS[t]) in existing:
            made[t] = existing[_key(GROUPS[t])]
            _save_playlists(sm, creds, made)
            print(f"{t} 채널의 기존 재생목록 연결: {made[t]}")
            continue
        pid = youtube_upload.create_playlist(f"AI PRISM | {GROUPS[t]}",
                                             f"AI PRISM by Seoul Economic Daily — {GROUPS[t]}.", creds)
        made[t] = pid
        _save_playlists(sm, creds, made)  # 하나 만들 때마다 저장 — 중간에 멈춰도 다시 만들지 않는다
        print(f"{t} 만듦: {pid}")


def _video_id(url: str) -> str:
    m = re.search(r"(?:v=|/shorts/)([\w-]{11})", url or "")
    return m.group(1) if m else ""


def backfill(creds: dict, dry_run: bool, limit: int = 0) -> None:
    """가로 영상만 재생목록에 넣는다(쇼츠는 넣지 않기로 함, 2026-11-30). 이미 들어간 쇼츠는 재생목록에서 뺀다."""
    s3 = boto3.client("s3", region_name="us-east-1")
    longs: dict[str, list[str]] = {}
    shorts: dict[str, set[str]] = {}
    for page in s3.get_paginator("list_objects_v2").paginate(Bucket=CMS_MEDIA_BUCKET, Prefix="media/prism-batch/"):
        for obj in page.get("Contents", []):
            if not obj["Key"].endswith(".status.json"):
                continue
            st = json.loads(s3.get_object(Bucket=CMS_MEDIA_BUCKET, Key=obj["Key"])["Body"].read())
            if st.get("type") not in TYPES:
                continue
            vid = _video_id(st.get("youtube_url"))
            if vid and vid not in longs.setdefault(st["type"], []):
                longs[st["type"]].append(vid)
            svid = _video_id(st.get("youtube_shorts_url"))
            if svid:
                shorts.setdefault(st["type"], set()).add(svid)
    token = youtube_upload._access_token(creds)
    total = 0
    for t in TYPES:
        pid = youtube_upload.playlist_for(t, creds)
        vids = longs.get(t, [])
        if not pid:
            print(f"{t}: 재생목록 없음 — 영상 {len(vids)}개 건너뜀(--create 먼저)")
            continue
        items = youtube_upload.playlist_items(pid, creds, token)
        todo = [v for v in vids if v not in items]
        drop = [(v, items[v]) for v in shorts.get(t, set()) if v in items]
        print(f"{t} {GROUPS[t]}: 가로 {len(vids)}개, 이미 {len(vids) - len(todo)}개, 넣을 것 {len(todo)}개, 뺄 쇼츠 {len(drop)}개")
        ops = [("remove", v, i) for v, i in drop] + [("add", v, "") for v in todo]
        for op, v, item_id in ops:
            if limit and total >= limit:
                break
            if dry_run:
                continue
            try:
                if op == "remove":
                    youtube_upload.remove_from_playlist(item_id, creds, token)
                else:
                    youtube_upload.add_to_playlist(v, pid, creds, token)
                total += 1
            except Exception as e:  # noqa: BLE001 — 지운 영상 등은 건너뛴다
                if "quotaExceeded" in str(e):
                    raise SystemExit(f"오늘 할당량을 다 씀 — 처리 {total}개. 내일 다시 실행하면 이어서 한다.")
                print(f"  {op} {v} 실패: {e}")
    print(("(dry-run) " if dry_run else "") + f"처리 {total}개")


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--create", action="store_true")
    p.add_argument("--backfill", action="store_true")
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("--limit", type=int, default=0, help="이번에 처리할 최대 개수(넣기·빼기 각 할당량 50) — 그날 업로드 몫을 남긴다")
    args = p.parse_args()
    creds = youtube_upload.load_credentials()
    if not creds:
        raise SystemExit("시크릿 ai-labs/prism-youtube 를 읽지 못했습니다")
    if args.create:
        create(creds, boto3.client("secretsmanager", region_name="us-east-1"))
    if args.backfill:
        backfill(creds, args.dry_run, args.limit)


if __name__ == "__main__":
    main()

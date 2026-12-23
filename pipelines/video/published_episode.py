"""영상만 복구할 때 CMS에 공개된 퀴즈와 그림을 원문에 다시 연결한다."""
from io import BytesIO
import re
from urllib.parse import urlsplit

import requests
from PIL import Image

from claim_guard import original_article
from config import AWS_REGION, CMS_MEDIA_BUCKET
from penguin_episode import SPEAKERS


def _panel(url, path):
    parsed = urlsplit(url)
    if (parsed.scheme != "https" or parsed.netloc != f"{CMS_MEDIA_BUCKET}.s3.{AWS_REGION}.amazonaws.com"
            or not parsed.path.startswith("/media/") or not parsed.path.endswith((".webp", ".png"))
            or parsed.query or parsed.fragment or ".." in parsed.path):
        raise ValueError("CMS 웹툰 주소가 아닙니다.")
    with requests.get(url, timeout=(5, 20), stream=True, allow_redirects=False) as response:
        if response.status_code != 200:
            raise ValueError("웹툰 조회 실패")
        buf = BytesIO()
        for chunk in response.iter_content(65536):
            if buf.tell() + len(chunk) > 12 * 1024 * 1024:
                raise ValueError("웹툰 파일 용량 초과")
            buf.write(chunk)
        with Image.open(buf, formats=["WEBP", "PNG"]) as im:
            if im.width * im.height > 16000000:
                raise ValueError("웹툰 크기 초과")
            im.convert("RGB").save(path)


def restore(webtoon, article, folder):
    images = webtoon.get("images") or []
    if len(images) != 8 or not images[0].get("penguin"):
        return {}
    if len({image["url"] for image in images}) != 8:
        raise ValueError("그림 중복")
    meta = images[0]["penguin"]
    cuts = []
    for n, (speaker, image) in enumerate(zip(SPEAKERS, images, strict=True), 1):
        who, _, line = image["caption"].partition("　")
        if who != speaker or not line.strip():
            raise ValueError("웹툰 대사 누락")
        cuts.append(dict(cut=n, speaker=who, line=line, narration=line))
    # 내부 각본은 공개하지 않으므로 원문의 실제 문장을 근거 후보로 다시 번호 매긴다.
    sentences = re.split(r"(?<=[.!?])\s+|\n+", original_article(article))
    facts = [{"fact_id": f"F{n}", "source_excerpt": line.strip()}
             for n, line in enumerate(sentences, 1) if len(line.strip()) >= 10]
    if len({f["source_excerpt"] for f in facts}) < 2:
        raise ValueError("원문 근거 부족")
    folder.mkdir(parents=True, exist_ok=True)
    for n, image in enumerate(images, 1):
        _panel(image["url"], folder / f"컷{n}.png")
    return dict(penguin_source="published", penguin=meta, cuts=cuts, selected_facts=facts,
                quiz=dict(meta["quiz"], fact_ids=[f["fact_id"] for f in facts]))

"""LENS 수집기 및 API의 원천별 사용처. 발행된 통계만 간추린다."""
from datetime import datetime, timezone, timedelta

# source ids are emitted by service/mylens/backend/run_pipeline.py
SOURCES = {
    "ecos": ("ECOS_API_KEY", "한국은행 환율·금리"),
    "finlife": ("FINLIFE_API_KEY", "금감원 은행별 대출금리"),
    "seoul_estate": ("SEOUL_API_KEY", "서울 아파트 매매"),
    "seoul_rent": ("SEOUL_API_KEY", "서울 전월세"),
    "dart": ("DART_API_KEY", "기업 공시"),
    "dart_recent": ("DART_API_KEY", "최근 공시 이력"),
    "bigkinds_sedaily": ("BIGKINDS_SEDAILY_API_KEY", "서울경제 기사"),
    "anthropic": ("ANTHROPIC_API_KEY", "기사 한 줄 요약"),
    "applyhome": ("DATA_GO_KR_KEY", "청약"),
    "gov_benefit": ("DATA_GO_KR_KEY", "공공 혜택"),
    "rone": ("RONE_API_KEY", "주택가격지수"),
    "kamis": ("KAMIS_API_KEY", "장보기"),
    "kosis": ("KOSIS_API_KEY", "소비자물가지수"),
    "sedaily_rss": (None, "서울경제 RSS"),
    "lens_rss": (None, "LENS RSS"),
    "krx_listed": (None, "상장사 목록"),
    "sedaily_leads": (None, "기사 리드"),
}
USES = {
    "DATA_GO_KR_AI11_KEY": "포항 방어 위판가 · 최근 14일",
    "SEOUL_API_KEY": "매매·전월세 / 실시간 혼잡도·주차",
    "SEOUL_API_KEY_2": "서울 과거 자료 보충",
    "SEOUL_SUBWAY_API_KEY": "지하철 도착 정보",
    "SEOUL_SUBWAY_API_KEY_2": "지하철 도착 정보 예비 키",
    "BIGKINDS_API_KEY": "일반 뉴스 검색",
    "DATA_GO_KR_KEY": "청약·공공 혜택",
    "DART_API_KEY": "기업 공시·실적",
}
STATUS = {"ok": "성공", "partial": "일부 수집", "error": "실패", "missing_key": "키 누락",
          "skipped": "건너뜀", "disabled": "비활성", "empty": "결과 없음"}


def stamp(value):
    try:
        dt = datetime.fromisoformat(str(value))
        if dt.tzinfo:
            return dt.astimezone(timezone(timedelta(hours=9))).strftime("%Y-%m-%d %H:%M")
    except ValueError:
        pass
    return None


def published(doc):
    if not isinstance(doc, dict) or doc.get("mode") != "live" or not stamp(doc.get("generatedAt")):
        raise ValueError
    records = {r["id"]: r for r in doc["sources"] if isinstance(r, dict) and r.get("id") in SOURCES}
    if not records:
        raise ValueError

    def number(n):
        return n if type(n) is int and n >= 0 else None

    rows = []
    for code, (alias, label) in SOURCES.items():
        r = records.get(code, {})
        rows.append(dict(alias=alias, label=label, result=STATUS.get(r.get("status"), "미확인"),
                         count=number(r.get("count")), calls=number(r.get("calls")), at=stamp(r.get("fetchedAt"))))
    return dict(at=stamp(doc["generatedAt"]), rows=rows)


def annotate(keys, publication):
    for key in keys:
        alias = key["alias"]
        legacy = key["name"].startswith("/")
        names = [label for a, label in SOURCES.values() if a == alias]
        if legacy:
            key["use"] = USES.get(alias) or " · ".join(names) or "사용처 미확인"
            key["issues"] = []
        if alias == "BIGKINDS_API_KEY":
            key["issues"].append("직접 호출 미확인")
            link = "사용처 미확인"
        elif alias == "ECOS_API_KEY" and not legacy:
            link = "LENS 달러 이력 갱신"
        elif alias == "DATA_GO_KR_AI11_KEY":
            link = "별도 일일 수집"
        elif alias == "ANTHROPIC_API_KEY" or alias.endswith("_2"):
            link = "조건부 사용"
        elif alias in ("SEOUL_SUBWAY_API_KEY", "OPINET_API_KEY"):
            link = "실시간 요청"
        elif legacy and alias == "ECOS_API_KEY":
            link = "일일 수집 · SSM 우선"
        else:
            link = "일일 수집"
        key["link"] = link
        # 공용 ECOS는 별도의 이력 갱신에 사용한다. 일일 결과를 중복 귀속하지 않는다.
        match = [r for r in (publication or {}).get("rows", []) if r["alias"] == alias]
        if not legacy and alias == "ECOS_API_KEY":
            match = []
        if match:
            key["result"] = " · ".join(dict.fromkeys(r["result"] for r in match))
            if any(r["result"] != "성공" for r in match):
                key["issues"].append("원천별 수집 결과 확인")
    return keys

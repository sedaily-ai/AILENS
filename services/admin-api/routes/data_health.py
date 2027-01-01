"""읽기 전용 MY LENS 점검. 수집 이력이 없는 경우 현재 응답으로 성공 시각을 추정하지 않는다."""
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from urllib.error import HTTPError

from shared.mylens_operations import SOURCES, STATUS, annotate, published, stamp as _stamp
from shared import data_sources as sources, response

KST = timezone(timedelta(hours=9))


def _date(value):
    try:
        return date.fromisoformat(str(value)[:10])
    except ValueError:
        return None


def _owner(label):
    if not label:
        return None
    return label if re.fullmatch(r"[가-힣A-Za-z ]{2,16}", label) else "등록됨"


def key_rows(meta, legacy, today, publication=None):
    rows = []
    for alias, suffix, use in sources.REGISTRY["shared"]:
        name = "shared/" + suffix
        record = (meta or {}).get(name)
        tags = {t["Key"]: t.get("Value", "").strip() for t in (record or {}).get("Tags", [])}
        issues = []
        if record is None:
            issues.append("메타데이터 조회 불가")
        elif not record:
            issues.append("등록 확인 필요")
        elif record.get("DeletedDate"):
            issues.append("삭제 예정")
        else:
            missing = [tag for tag in ("Provider", "IssuedBy", "Owner") if not tags.get(tag)]
            if missing:
                issues.append("태그 누락 · " + ", ".join(missing))
        if legacy and alias in legacy:
            issues.append("SSM에도 등록")
        expiry = _date(tags.get("ExpiresAt"))
        if tags.get("ExpiresAt") and str(expiry) != tags["ExpiresAt"]:
            issues.append("만료일 형식 확인")
            expiry = None
        if expiry and expiry <= today + timedelta(days=30):
            issues.append("만료일 경과" if expiry < today else "30일 이내 만료")
        rows.append(dict(name=name, use=use, alias=alias, issues=issues, owner=_owner(tags.get("Owner")),
                         expiry=expiry and expiry.isoformat(), accessed=_stamp((record or {}).get("LastAccessedDate"))))
    aliases = [r[0] for r in sources.REGISTRY["shared"]] + sources.REGISTRY["legacy"]
    for alias in dict.fromkeys(aliases):
        if legacy and alias in legacy:
            rows.append(dict(name="/my-lens/prod/" + alias, alias=alias, use="기존 수집기",
                             owner=None, expiry=None, accessed=None, issues=[]))
    return annotate(rows, publication)


def feed_rows(live, hub, now):
    rows = []
    states = live.get("states") or {}

    def add(name, source, screen, basis, count, unit, stamp=None, state=None, days=None, issues=None):
        flags = list(issues or [])
        if not isinstance(basis, str):
            basis = None
        if basis and basis != "대표 지점 등록 기준" and not re.fullmatch(r"[0-9Q ~-]{4,32}", str(basis)):
            basis = None
        if state and states.get(state) != "live":
            flags.append("수집 상태 확인 필요")
        if not count or not basis:
            flags.append("자료 부족")
        if days and basis:
            observed = _date(basis)
            if not observed or observed > now.date():
                flags.append("기준일 확인 필요")
            elif (now.date()-observed).days > days:
                flags.append(f"기준일 {days}일 초과")
        rows.append(dict(name=name, source=source, screen=screen, basis=basis, count=count,
                         unit=unit, collected=_stamp(stamp), issues=flags))

    if live:
        market = live.get("market") or {}
        rates = live.get("interest") or {}
        yen = (live.get("travel") or {}).get("yen") or {}
        basket = live.get("basket") or {}
        stocks = live.get("stocks") or {}
        sales = live.get("aptSale") or {}
        districts = sales.get("districts") or {}
        housing = live.get("housing") or {}

        def gaps(records, field=None, label="서울 25개 구 중 일부 누락"):
            available = {k for k, v in records.items() if v and (not field or v.get(field))}
            if len(available) == 25:
                return []
            expected = {k for k in live.get("guCodes", {}) if re.fullmatch(r"[가-힣]{1,5}구", k)}
            if len(expected) == 25:
                return [label + " · " + ", ".join(sorted(expected - available))]
            return [label]

        def period(values):
            labels = sorted({v for v in values if isinstance(v, str) and re.fullmatch(r"[0-9Q-]{4,10}", v)})
            return None if not labels else ' ~ '.join(dict.fromkeys([labels[0], labels[-1]]))

        def pair(obj, pairs):
            return [obj[k] for k, v in pairs if obj.get(k) and obj.get(v) is not None]

        fx = pair(market, [('fxPrevDate','fxPrev'),('fxDate','fx')])
        mortgage = pair(rates, [('ecosPrevMonth','ecosPrev'),('ecosMonth','ecosLatest')])
        series = [p.get('date') for p in yen.get('series', []) if p.get('value')]
        add("원·달러", "한국은행 ECOS", "환전", market.get("fxDate"), len(fx), "개 고시값", state="market", days=7,
            issues=[] if len(fx)==2 else ["직전 고시 확인"])
        add("원·엔", "한국은행 ECOS", "여행 준비 · 환전", yen.get("date"), len(series), "일", days=7)
        rows[-1]["period"] = period(series)
        add("주택담보대출 금리", "한국은행 ECOS", "내 집 마련", period(mortgage), len(mortgage), "개월", state="interest")
        items = basket.get("items") or []
        add("서울 장보기", "KAMIS", "생활비 관리", basket.get("regday"), len(items), "품목",
            basket.get("fetchedAt"), "basket", 7, ["비교 가격 누락"] if any(not p.get("prevPrice") for p in items) else [])
        add("아파트 매매", "국토교통부", "내 집 마련", period(r.get("month") for r in districts.values()),
            sum(bool(r.get("medianMan")) for r in districts.values()), "개 구", sales.get("fetchedAt"),
            issues=gaps(districts, "medianMan"))
        rent = [r for r in housing.values() if r.get("deposit")]
        add("아파트 전세", "서울 열린데이터광장", "내 집 마련", period(r.get("depositMonth") for r in rent),
            len(rent), "개 구", state="housing", issues=gaps(housing, "deposit"))
        add("기업 실적", "OpenDART", "주식 투자", period(r.get("quarter") for r in stocks.values()),
            len(stocks), "개사", state="stock")
        cpi = live.get("kosisCpi") or {}
        add("소비자물가지수", "KOSIS", "생활비 관리", cpi.get("period"), len(cpi.get("items") or []),
            "개 항목", cpi.get("fetchedAt"))
        index = live.get("roneIndex") or {}
        add("주택가격지수", "한국부동산원 R-ONE", "내 집 마련", index.get("period"),
            len(index.get("districts") or {}), "개 구", index.get("fetchedAt"), days=21,
            issues=gaps(index.get("districts") or {}))
        dart = live.get("dartCoverage") or {}
        add("기업 공시", "OpenDART", "주식 투자", dart.get("to"), int(dart.get("days") or 0),
            "일", dart.get("checkedAt"), "disclosure", 3,
            [] if dart.get("days") == dart.get("target") else ["공시 보관 기간 부족"])
        rows[-1]["period"] = period([dart.get("from"), dart.get("to")])
        places = live.get("districts") or {}
        add("혼잡도 지원 지역", "서울 열린데이터광장", "우리 동네", "대표 지점 등록 기준",
            sum(bool(r.get("place")) for r in places.values()), "개 구", state="commute",
            issues=gaps(places, "place", "대표 지점 미등록"))
    if hub:
        if not isinstance(hub.get("items"), list):
            raise ValueError
        stamp = _stamp(hub.get("asOf"))
        add("Data Hub 공개 목록", "Data Hub", "경제 흐름 · 지표 상세", stamp and stamp[:10],
            len(hub.get("items") or []), "개 지표", hub.get("asOf"), days=7)
    return rows


def _probe(fn):
    try:
        return fn(), None
    except HTTPError as exc:
        return None, f"HTTP {exc.code}"
    except TimeoutError:
        return None, "응답 시간 초과"
    except Exception:
        return None, "연결·권한 또는 응답 형식 확인"


def _catalog():
    data = sources.catalog()
    if data is None:
        return None
    history = []
    for row in data["runs"]:
        counts = row["counts"]
        history.append(dict(at=_stamp(row["at"]), status=row["status"], sources=[
            dict(name=label, result=STATUS.get(counts[code][0], "미확인"), count=counts[code][1])
            for code, (_, label) in SOURCES.items() if code in counts
        ]))
    series = []
    for row in data["series"]:
        points = row["points"]
        if not points or not all(isinstance(p, list) and len(p) == 3 and isinstance(p[0], str)
                                 and type(p[1]) in (float, int) and isinstance(p[2], bool) for p in points):
            raise ValueError("invalid series")
        series.append({k: row[k] for k in ("code", "name", "topic", "source", "cadence", "unit", "points")})
    return dict(series=series, runs=history)


def handle_summary(body, path_params, query_params):
    checks = {"MY LENS": lambda: sources.public_feed("live"), "Data Hub": lambda: sources.public_feed("hub"),
              "공용 키": sources.shared_metadata, "기존 SSM": sources.legacy_names,
              "최근 발행본": lambda: published(sources.public_feed("briefing")),
              "SSM 일괄 접근 기록": sources.last_batch_read, "데이터 카탈로그": _catalog}
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = dict(zip(checks, pool.map(_probe, checks.values())))
    errors = [f"{name} · {err}" for name, (_, err) in results.items() if err]
    now = datetime.now(KST)
    live, hub, meta, legacy, publication, batch, catalog = (v for v, _ in results.values())
    rows = []
    for name, feed in [("MY LENS", live), ("Data Hub", hub)]:
        if feed is None:
            continue
        try:
            if not feed or ("states" if name == "MY LENS" else "items") not in feed:
                raise ValueError
            rows.extend(feed_rows(feed, {}, now) if name == "MY LENS" else feed_rows({}, feed, now))
        except (TypeError, ValueError, AttributeError, KeyError):
            errors.append(name+" · 응답 형식 확인")
    pipeline = _stamp((live or {}).get("pipelineAt"))
    if live and (not pipeline or pipeline < _stamp(now - timedelta(hours=30))):
        errors.append("MY LENS · 일괄 수집 시각 누락 또는 30시간 경과")
    if publication and pipeline and publication["at"] != pipeline:
        errors.append("최근 발행본과 MY LENS 수집 시각이 다릅니다")
    if catalog and catalog["runs"]:
        last = catalog["runs"][0]
        if last["status"] != "published":
            errors.append("최근 수집 또는 이력 저장 실패 · 직전 보관 자료 표시")
        elif publication and last["at"] != publication["at"]:
            errors.append("카탈로그와 최신 발행본의 시각이 다릅니다")
    return response.ok(dict(catalog=catalog, publication=publication, batchRead=_stamp(batch), pipeline=pipeline, checked=_stamp(now), liveAt=_stamp(live and live.get("asOf")), errors=errors,
                            feeds=rows, keys=key_rows(meta, legacy, now.date(), publication)))

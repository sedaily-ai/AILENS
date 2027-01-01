"""증권/산업/시그널 탭을 지면(인쇄판)만으로 채우는 동작 시험 (2026-12-09).

run.py 는 무거운 의존성(publishing, lens_cms_client 등)을 가져오므로, 그 모듈들을 가짜로 바꿔 끼워
main() 을 끝까지 실행한다. Bedrock·S3·DB 호출은 없다.
"""
import importlib.util
import sys
import types
from datetime import datetime
from pathlib import Path

import pytest

RUN_PY = Path(__file__).parent / "run.py"
KST_TZ = None  # run.KST 를 그대로 쓴다


def _art(key, title, paper_number=None, paragraph=None, top="산업", signal=False, length=500, sub=""):
    return {
        "nsid": key, "key": key, "title": title, "sub_title": sub, "top_category": top,
        "categories": [top], "is_market_signal": signal, "content": "본문" * 300, "content_len": length,
        "url": f"https://www.sedaily.com/article/{key}", "paper_number": paper_number,
        "paper_paragraph": paragraph, "paper_publish_date": "20261208" if paper_number else None,
    }


class _Env:
    """가짜 모듈 묶음 + run.py 로드/실행 도우미."""

    def __init__(self, monkeypatch, *, front=(), paper=(), web=(), weekday_date="2026-12-08", seen=(), publish_status=None):
        self.published = []  # (key, paper_section, display_order)
        self.seen_marked = []  # (key, meta)
        self.fetch_articles_calls = 0
        self.publish_status = publish_status or (lambda article: "published")
        env = self

        publishing = types.ModuleType("publishing")
        publishing.load_module = lambda name, path: types.SimpleNamespace()
        publishing.get_revalidate_secret = lambda session, log_prefix=None: None
        publishing.notify_revalidate = lambda *a, **k: None
        publishing.already_published = lambda url: False

        def publish_article(article, out_dir, s3, today, **kw):
            status = env.publish_status(article)
            if status != "failed":
                env.published.append((article["key"], kw["paper_section"], kw["display_order"]))
            return status

        publishing.publish_article = publish_article

        cms = types.ModuleType("lens_cms_client")
        cms.list_published_today = lambda date_iso: []
        cms.seen_exists = lambda pipeline, keys: {k for k in keys if k in seen}
        cms.seen_mark = lambda pipeline, key, **meta: env.seen_marked.append((key, meta))
        cms.log_selection_run = lambda **kw: None

        classify = types.ModuleType("classify")

        def _boom(*a, **k):
            raise AssertionError("LLM(classify)를 호출하면 안 된다")

        classify.score_articles = _boom
        classify.select_general_articles = _boom

        config = types.ModuleType("config")
        config.AWS_REGION = "us-east-1"

        for name, mod in {"publishing": publishing, "lens_cms_client": cms, "classify": classify, "config": config}.items():
            monkeypatch.setitem(sys.modules, name, mod)
        monkeypatch.setenv("SEEN_BACKEND", "pg")
        monkeypatch.setenv("AWS_DEFAULT_REGION", "us-east-1")
        monkeypatch.delenv("MUSTKNOW_GENERAL_DAILY_CAP", raising=False)
        monkeypatch.delenv("MUSTKNOW_MAX_PUBLISH", raising=False)

        spec = importlib.util.spec_from_file_location("mustknow_run_under_test", RUN_PY)
        self.run = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.run)
        monkeypatch.setattr("cost_hold.require_generation_enabled", lambda: None)  # 위 모의 발행만 허용

        fixed = datetime.fromisoformat(weekday_date + "T09:00:00").replace(tzinfo=self.run.KST)

        class _FixedDT(datetime):
            @classmethod
            def now(cls, tz=None):
                return fixed

        self.run.datetime = _FixedDT

        def fetch_articles(date):
            env.fetch_articles_calls += 1
            return list(web)

        self.run.discovery = types.SimpleNamespace(
            fetch_articles=fetch_articles,
            fetch_front_page=lambda d: list(front),
            fetch_paper_candidates=lambda d: list(paper),
        )

    def main(self):
        self.run.main()

    def by_tab(self, tab):
        return [k for k, section, _ in self.published if section == tab]


def test_tabs_follow_paper_order_top_first(monkeypatch):
    paper = [
        _art("s3", "코스피 외국인 순매수 확대", 3, "BOX", top="증권"),
        _art("s2b", "삼성전자 반도체 투자 발표", 2, "BOX", top="증권"),
        _art("s2t", "금융당국 공매도 재개 논의", 2, "TOP", top="증권"),
        _art("s5", "환율 1400원 돌파 우려", 5, "BOX", top="증권"),
        _art("s9", "미국 금리 동결 전망 우세", 9, "BOX", top="증권"),
    ]
    env = _Env(monkeypatch, paper=paper)
    env.main()
    assert env.by_tab("증권") == ["s2t", "s2b", "s3", "s5"]  # 4건 상한, 9면은 탈락
    assert [o for k, sec, o in env.published if sec == "증권"] == [0, 1, 2, 3]


def test_shortfall_publishes_fewer_and_does_not_fall_back(monkeypatch):
    paper = [
        _art("g1", "마켓시그널 반도체 업황 반등", 4, "BOX", top="증권", signal=True),
        _art("g2", "마켓시그널 2차전지 소재 수요", 6, "BOX", top="증권", signal=True),
    ]
    # 지면 정보가 없는 같은 탭 기사는 웹 게재분에 있어도 채우지 않는다.
    web = [_art(f"w{i}", f"웹 전용 {'가나다라마'[i]*6} 기사", None, None, top="증권", signal=True) for i in range(5)]
    env = _Env(monkeypatch, paper=paper, web=web)
    env.main()
    assert env.by_tab("시그널") == ["g1", "g2"]
    assert not any(k.startswith("w") for k, _, _ in env.published)


def test_tabs_are_split_by_category_and_signal_wins(monkeypatch):
    paper = [
        _art("a", "증권 기사", 2, top="증권"),
        _art("b", "산업 기사", 3, top="산업"),
        _art("c", "시그널 기사(증권 카테고리)", 4, top="증권", signal=True),
        _art("d", "정치 기사", 1, top="정치"),
    ]
    env = _Env(monkeypatch, paper=paper)
    env.main()
    assert env.by_tab("증권") == ["a"]
    assert env.by_tab("산업") == ["b"]
    assert env.by_tab("시그널") == ["c"]
    assert "d" not in [k for k, _, _ in env.published]


def test_never_calls_llm_and_skips_web_xml_when_general_is_off(monkeypatch):
    env = _Env(monkeypatch, paper=[_art("a", "증권 기사", 2, top="증권")], web=[_art("x", "웹", None, top="증권")])
    env.main()  # classify 가짜가 호출되면 AssertionError
    assert env.fetch_articles_calls == 0
    assert env.published == [("a", "증권", 0)]


def test_seen_and_prefilters_apply_to_paper_candidates(monkeypatch):
    paper = [
        _art("seen1", "이미 본 기사", 2, top="증권"),
        _art("short", "너무 짧은 기사", 3, top="증권", length=100),
        _art("prism", "프리즘 기사", 4, top="증권", sub="■AI 프리즘 [증권]"),
        _art("disc", "기업 공시 [12월 8일]", 5, top="증권"),
        _art("ok", "정상 기사", 6, top="증권"),
    ]
    env = _Env(monkeypatch, paper=paper, seen={"seen1"})
    env.main()
    assert env.by_tab("증권") == ["ok"]


def test_seen_is_marked_with_paper_method_only_for_published(monkeypatch):
    paper = [_art("a", "코스피 외국인 순매수 확대", 2, top="증권"), _art("b", "환율 1400원 돌파 우려", 3, top="증권")]
    env = _Env(monkeypatch, paper=paper, publish_status=lambda art: "failed" if art["key"] == "a" else "published")
    env.main()
    assert [k for k, _ in env.seen_marked] == ["b"]
    assert env.seen_marked[0][1]["rank_method"] == "paper"


def test_front_page_articles_are_not_reused_in_tabs(monkeypatch):
    front = [_art("f1", "1면 증권 기사", 1, "TOP", top="증권")]
    paper = [_art("f1", "1면 증권 기사", 1, "TOP", top="증권"), _art("s2", "증권 2면", 2, top="증권")]
    env = _Env(monkeypatch, front=front, paper=paper)
    env.main()
    assert env.by_tab("전체") == ["f1"]
    assert env.by_tab("증권") == ["s2"]


def test_sunday_skips_all_tabs(monkeypatch):
    env = _Env(monkeypatch, weekday_date="2026-12-06", front=[_art("f", "1면", 1, top="정치")], paper=[_art("a", "증권", 2, top="증권")])
    env.main()
    assert env.published == []


def test_no_candidates_exits_normally(monkeypatch):
    env = _Env(monkeypatch)
    env.main()  # SystemExit 없이 끝나야 한다(예전엔 후보가 있고 발행 0건이면 exit 1)
    assert env.published == []


def test_exits_nonzero_only_when_attempts_all_fail(monkeypatch):
    paper = [_art("a", "증권 A", 2, top="증권")]
    env = _Env(monkeypatch, paper=paper, publish_status=lambda art: "failed")
    with pytest.raises(SystemExit) as exc:
        env.main()
    assert exc.value.code == 1


def test_already_full_tabs_do_not_attempt_or_fail(monkeypatch):
    paper = [_art(f"s{i}", f"{'가나다라마바'[i]*8} 증권 기사", i + 2, top="증권") for i in range(6)]
    env = _Env(monkeypatch, paper=paper)
    env.run.lens_cms_client.list_published_today = lambda d: [
        {"body_inline": {"paper_section": "증권"}} for _ in range(4)
    ]
    env.main()
    assert env.published == []


def test_rank_ignores_candidates_without_paper_number(monkeypatch):
    env = _Env(monkeypatch)
    ranked = env.run._rank_tab_candidates([
        _art("n", "지면 없음", None), _art("p", "지면 있음", 7), {**_art("x", "비정상", "A"), "paper_number": "A"},
    ])
    assert [a["key"] for a in ranked] == ["p"]


def test_source_has_no_scoring_left():
    src = RUN_PY.read_text(encoding="utf-8")
    assert "score_articles" not in src
    assert "import ddb_prompt" not in src
    assert 'load_prompt("mustknow")' not in src
    assert "_TAB_THRESHOLD" not in src
    classify_src = (Path(__file__).parent / "classify.py").read_text(encoding="utf-8")
    assert "def score_articles" not in classify_src

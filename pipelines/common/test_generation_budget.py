"""공유 비용 원장과 네트워크 경계. 실제 AWS 요청은 없다."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
import io
import json
from threading import Barrier, Lock
from unittest.mock import Mock

from botocore.exceptions import ClientError
import pytest

import bedrock_client
from bedrock_models import profile_arn
from cost_hold import GenerationPaused
import generation_budget as budget
import podcast_voice


class Store:
    def __init__(self):
        self.day = date(2027, 1, 1)  # 금요일, 전날 목요일과 같은 주
        self.state = dict(version=1, as_of_kst=self.day.isoformat(), days={}, pending={},
                          week_other=budget.WEEK_MIN, month_other=budget.MONTH_MIN)
        self.version = 0
        self.lock = Lock()
        self.first_reads = None

    def get_object(self, **kwargs):
        with self.lock:
            version = self.version
            snapshot = json.dumps(self.state).encode()
        if version == 0 and self.first_reads:
            self.first_reads.wait(timeout=5)
        return dict(ETag=str(version), Body=io.BytesIO(snapshot))

    def put_object(self, IfMatch, Body, **kwargs):
        with self.lock:
            if IfMatch != str(self.version):
                raise ClientError({"Error": {"Code": "PreconditionFailed"},
                                   "ResponseMetadata": {"HTTPStatusCode": 412}}, "PutObject")
            self.state = json.loads(Body)
            self.version += 1


@pytest.fixture
def store(monkeypatch):
    fake = Store()
    monkeypatch.setattr(budget, "today", lambda: fake.day)
    monkeypatch.setenv("LENS_BUDGET_BUCKET", "offline")
    monkeypatch.setattr(budget.boto3, "client", Mock(return_value=fake))
    return fake


def test_thursday_and_new_month(store):
    store.state["days"] = {"2026-12-30": 33, "2026-12-31": 55, "2027-01-01": 12}
    assert budget.balances(store.state, store.day) == (budget.WEEK_MIN + 67, budget.MONTH_MIN + 12)
    store.day = date(2027, 1, 7)
    store.state["as_of_kst"] = store.day.isoformat()
    assert budget.balances(store.state, store.day) == (budget.WEEK_MIN, budget.MONTH_MIN + 12)


@pytest.mark.parametrize("name,limit", [("month_other", budget.MONTH), ("week_other", budget.WEEK)])
def test_both_caps_and_failed_request(store, name, limit):
    store.state[name] = limit - 10
    budget.reserve(10, "unanswered")
    with pytest.raises(GenerationPaused):
        budget.reserve(1, "no-room")
    assert len(store.state["pending"]) == 1


def test_optional_review_and_actual_amount(store):
    store.state["week_other"] = budget.REVIEW
    with pytest.raises(GenerationPaused):
        budget.reserve_voice(optional=True)
    finish = budget.reserve_voice(optional=False)
    finish({"promptTokenCount": 300, "candidatesTokenCount": 1550, "totalTokenCount": 1850})
    assert store.state["days"] == {"2027-01-01": 28200}
    assert not store.state["pending"]


def _race_last_allowance(store):
    store.first_reads = Barrier(2)
    def book():
        try:
            budget.reserve(20, "test")
        except GenerationPaused:
            return False
        return True
    with ThreadPoolExecutor(2) as pool:
        assert sorted([job.result() for job in [pool.submit(book), pool.submit(book)]]) == [False, True]
    assert len(store.state["pending"]) == 1


def test_concurrent_last_allowance(store):
    store.state["week_other"] = budget.WEEK - 20
    _race_last_allowance(store)


@pytest.mark.parametrize("bad", ["missing", "stale", "unavailable", "overdrawn", "corrupt", "unsettled"])
def test_no_paid_call_without_budget(store, monkeypatch, bad):
    if bad == "missing":
        monkeypatch.delenv("LENS_BUDGET_BUCKET")
    elif bad == "stale":
        store.day += timedelta(days=1)
    elif bad == "unavailable":
        store.get_object = Mock(side_effect=TimeoutError)
    elif bad == "overdrawn":
        store.state["month_other"] = budget.MONTH
    elif bad == "corrupt":
        store.state["days"]["2027-01-01"] = -1
    else:
        store.state["pending"]["other"] = dict(date="2026-12-31", amount=1)
    monkeypatch.setattr(bedrock_client, "_get_client", lambda: pytest.fail("Bedrock"))
    monkeypatch.setattr(podcast_voice.google_tts, "request_wav", lambda *a, **kw: pytest.fail("Google"))
    monkeypatch.setattr(podcast_voice, "_podcast_key", lambda: "fake")
    monkeypatch.setenv("PODCAST_GOOGLE_TTS_ENABLED", "1")
    with pytest.raises(GenerationPaused):
        bedrock_client.call_text("a", "b")
    with pytest.raises(GenerationPaused):
        podcast_voice.preview_wav("테스트", "Algieba")


def test_no_refund_after_timeout(store, monkeypatch):
    client = Mock()
    client.converse.side_effect = TimeoutError()
    monkeypatch.setattr(bedrock_client, "_get_client", lambda: client)
    with pytest.raises(TimeoutError):
        bedrock_client.call_text("a", "b")
    assert len(store.state["pending"]) == 1
    client.converse.assert_called_once()


def test_registered_prices_and_usage(store, monkeypatch):
    with pytest.raises(GenerationPaused):
        budget.reserve_text("unknown", ["a"], 100)
    client = Mock()
    client.converse.return_value = dict(usage=dict(inputTokens=100, outputTokens=20,
                                                   cacheWriteInputTokens=50, cacheReadInputTokens=100),
                                        output={"message": {"content": [{"text": "ok"}]}})
    monkeypatch.setattr(bedrock_client, "_get_client", lambda: client)
    assert bedrock_client.call_text("a", "b", model=profile_arn("letters_sonnet5")) == "ok"
    assert store.state["days"] == {"2027-01-01": 682}
    assert not store.state["pending"]


def test_reconcile_exactly_once(store):
    finish = budget.reserve(100, "model")
    finish(1)
    with pytest.raises(GenerationPaused):
        finish(1)
    assert sum(store.state["days"].values()) == 1


def test_unexpected_price_requires_review(store):
    finish = budget.reserve(100, "model")
    with pytest.raises(GenerationPaused):
        finish(101)
    with pytest.raises(GenerationPaused):
        budget.reserve(1, "blocked")
    assert sum(store.state["days"].values()) == 101


def test_planned_rollover_preserves_the_other_period_and_stops_at_end(store):
    store.state.update(as_of_kst="2026-12-31", days={"2026-12-31": 400},
                       week_other=75 * budget.USD, month_other=390 * budget.USD,
                       plan={"through_kst": "2027-01-08",
                             "weeks": {"2027-01-07": 77 * budget.USD},
                             "months": {"2027-01-01": 330 * budget.USD}})
    # 연도가 바뀌어도 12월 31일부터 시작한 주의 충당액과 지출은 남는다.
    budget.reserve(1000, "text")(500)
    assert budget.balances(store.state, store.day) == (75_000_900, 330_000_500)
    assert store.state["as_of_kst"] == "2027-01-01"
    store.day = date(2027, 1, 8)
    budget.reserve(2000, "text")(100)
    assert budget.balances(store.state, store.day) == (77_000_100, 330_000_600)
    store.day += timedelta(days=1)
    with pytest.raises(GenerationPaused):
        budget.reserve(1, "expired")
    assert store.state["as_of_kst"] == "2027-01-08"


def test_rollover_blocks_on_missing_reserve_or_unsettled_request(store):
    store.state["plan"] = {"through_kst": "2027-02-01", "weeks": {}, "months": {}}
    finish = budget.reserve(10, "first")
    store.day += timedelta(days=1)
    with pytest.raises(GenerationPaused):
        budget.reserve(1, "pending")
    finish(5)
    budget.reserve(10, "same-week")(7)
    store.day = date(2027, 1, 7)
    with pytest.raises(GenerationPaused):
        budget.reserve(1, "missing")
    assert sum(store.state["days"].values()) == 12


def test_rollover_conflict_cannot_double_book(store):
    store.state.update(as_of_kst="2026-12-31",
                       plan={"through_kst": "2027-01-01", "weeks": {},
                             "months": {"2027-01-01": budget.MONTH - 20}})
    _race_last_allowance(store)
    assert store.state["as_of_kst"] == "2027-01-01"
    assert store.state["month_other"] == budget.MONTH - 20


def test_prepare_future_plan(monkeypatch):
    from pathlib import Path
    monkeypatch.syspath_prepend(str(Path(__file__).resolve().parents[2] / "scripts/ops"))
    from prepare_lens_budget import prepare
    today = date(2026, 12, 31)
    plan = {"through_kst": "2027-01-07", "weeks": {"2027-01-07": "72.50"},
            "months": {"2027-01-01": "319.001"}}
    state = prepare(None, "72", "320", today, plan)
    assert budget.balances(state, date(2027, 1, 7)) == (72_500_000, 319_001_000)
    for bad in ({"months": {}}, {"weeks": {}}, {"weeks": {"2027-01-06": "100"}},
                {"months": {"2027-01-01": "318"}}, {"through_kst": "2026-12-30"}):
        with pytest.raises(ValueError):
            prepare(None, "72", "320", today, plan | bad)

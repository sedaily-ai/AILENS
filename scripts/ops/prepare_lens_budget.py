"""비공개 비용 원장 갱신안만 로컬에 만든다. AWS 접근·배포 기능 없음."""
import argparse
from decimal import Decimal, ROUND_UP
from datetime import date, timedelta
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "pipelines/common"))
import generation_budget as budget  # noqa: E402


def dollars(value):
    amount = Decimal(value)
    if not amount.is_finite() or amount < 0:
        raise ValueError("유한한 양수 또는 0을 입력하세요.")
    return int((amount * budget.USD).to_integral_value(rounding=ROUND_UP))


def compile_plan(plan, day):
    """KST 기준으로 새로 시작하는 각 목요일과 월초에 명시적인 충당액이 있어야 한다."""
    through = date.fromisoformat(plan["through_kst"])
    if through <= day:
        raise ValueError("자동 이월 종료일은 오늘 이후로 지정하세요.")
    result = {"through_kst": through.isoformat(), "weeks": {}, "months": {}}
    for label, minimum, offset in (("weeks", budget.WEEK_MIN, 0), ("months", budget.MONTH_MIN, 1)):
        for key, value in plan[label].items():
            stamp = date.fromisoformat(key)
            if not day < stamp <= through or budget.periods(stamp)[offset] != stamp or stamp.isoformat() != key:
                raise ValueError(f"잘못된 충당액 적용일 {key}")
            amount = dollars(str(value))
            if amount < minimum:
                raise ValueError(f"충당액 부족 {key}")
            result[label][key] = amount
    current = day
    while current < through:
        current += timedelta(days=1)
        for start, label in zip(budget.periods(current), ("weeks", "months")):
            if current == start and start.isoformat() not in result[label]:
                raise ValueError(f"충당액 누락 {start}")
    return result


def prepare(old, week, month, day, plan=None):
    if old is not None:
        if old["version"] != 1 or old["as_of_kst"] == "REVIEW" or old["pending"]:
            raise ValueError("미정산·예외 내역을 먼저 검토하세요.")
        if old["as_of_kst"] > day.isoformat():
            raise ValueError("미래 원장입니다.")
    state = dict(version=1, as_of_kst=day.isoformat(), week_other=dollars(week),
                 month_other=dollars(month), days=old["days"] if old is not None else {}, pending={})
    if plan is not None:
        state["plan"] = compile_plan(plan, day)
    budget.balances(state, day)
    return state


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--initial", action="store_true", help="첫 도입 때만 사용")
    source.add_argument("--previous", type=Path, help="최신 원장 JSON")
    parser.add_argument("--week-other", required=True, help="이번 목~수 원장 외 지출·충당액 USD")
    parser.add_argument("--month-other", required=True, help="이번 달 원장 외 지출·충당액 USD")
    parser.add_argument("--plan", type=Path, help="선택 사항. 이월 종료일과 다음 주·월별 충당액 JSON")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    old = json.loads(args.previous.read_text()) if args.previous else None
    day = budget.today()
    plan = json.loads(args.plan.read_text(), parse_float=Decimal) if args.plan else None
    state = prepare(old, args.week_other, args.month_other, day, plan)
    week, month = budget.balances(state, day)
    with args.out.open("x", encoding="utf-8") as output:
        json.dump(state, output, indent=2)
    print(f"{day} KST · 주 잔액 ${(budget.WEEK-week)/budget.USD:.6f} · 월 잔액 ${(budget.MONTH-month)/budget.USD:.6f}")


if __name__ == "__main__":
    main()

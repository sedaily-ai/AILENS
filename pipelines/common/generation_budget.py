"""발행용 모델 비용 원장. 정수 단위는 1 USD의 백만분의 일이다.

여러 ECS 태스크와 관리자 음성 미리듣기가 같은 비공개 S3 객체를 사용한다.
저장소 장애·미집계·실패 시 잔액이 늘어나면 안 된다. 요청 전에 먼저 차감하고,
공급자의 응답을 확인한 경우에만 한 번 정산한다.
"""
from datetime import datetime, timedelta, timezone, date
import json
import os
import uuid

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError

from bedrock_models import ACCOUNT_ID, PROFILES
from cost_hold import GenerationPaused

KST = timezone(timedelta(hours=9))
USD = 1_000_000
WEEK, MONTH, REVIEW = 100 * USD, 400 * USD, 90 * USD
KEY = "ops/lens-cost/production-v1.json"
# 미리 확보하는 인프라·미태깅 비용. 1월 운영안에서 높은 주의 금액을 사용한다.
WEEK_MIN = 71_850_000
MONTH_MIN = 318_190_000
# scripts/ops/lens-daily-cost.py의 정가를 100배한 값. 입력, 출력, 캐시 읽기, 쓰기 순서.
RATES = {"sonnet5": (220, 1100, 22, 440), "sonnet46": (330, 1650, 33, 4125),
         "haiku55": (11, 55, 11, 22)}
FIELDS = ("inputTokens", "outputTokens", "cacheReadInputTokens", "cacheWriteInputTokens")


def today():
    return datetime.now(KST).date()


def periods(day):
    return day - timedelta(days=(day.weekday() - 3) % 7), day.replace(day=1)


def _amount(n):
    if type(n) is not int or n < 0:
        raise GenerationPaused("비용 원장에 잘못된 금액이 있습니다.")
    return n


def allocation(state, day):
    """승인된 기간별 충당액만 선택한다. 기존 일일 원장의 유효기간은 연장하지 않는다."""
    if state.get("version") != 1 or state.get("as_of_kst") == "REVIEW":
        raise GenerationPaused("비용 원장 검토 필요")
    recorded = date.fromisoformat(state["as_of_kst"])
    if recorded > day:
        raise GenerationPaused("비용 기준일 오류")
    if day == recorded:
        return _amount(state["week_other"]), _amount(state["month_other"])
    plan = state.get("plan")
    if not plan or day > date.fromisoformat(plan["through_kst"]):
        raise GenerationPaused("오늘의 비용 기준액 확인이 필요합니다.")
    week, month = periods(day)
    previous_week, previous_month = periods(recorded)
    weekly = state["week_other"] if week == previous_week else plan["weeks"].get(week.isoformat())
    monthly = state["month_other"] if month == previous_month else plan["months"].get(month.isoformat())
    return _amount(weekly), _amount(monthly)


def balances(state, day):
    week, month = periods(day)
    weekly, monthly = allocation(state, day)
    if weekly < WEEK_MIN or monthly < MONTH_MIN:
        raise GenerationPaused("인프라·외부 비용 충당액이 부족합니다.")
    # 기존 잔액은 기준액에 포함하며, 최초 운영 이후 발생분은 날짜별로 보유한다.
    for stamp, amount in state["days"].items():
        d = date.fromisoformat(stamp)
        if d > day:
            raise GenerationPaused("비용 기준일 오류")
        if d >= week:
            weekly += _amount(amount)
        if d >= month:
            monthly += _amount(amount)
    for item in state["pending"].values():
        if date.fromisoformat(item["date"]) != day:
            raise GenerationPaused("이전 날짜의 미정산 호출을 확인하세요.")
        weekly += _amount(item["amount"])
        monthly += item["amount"]
    return weekly, monthly


def _change(update):
    bucket = os.environ.get("LENS_BUDGET_BUCKET")
    if not bucket:
        raise GenerationPaused("공유 비용 원장 미설정")
    try:
        client = boto3.client("s3", region_name="us-east-1", config=Config(
            retries={"total_max_attempts": 1}, connect_timeout=3, read_timeout=5))
        target = dict(Bucket=bucket, Key=KEY, ExpectedBucketOwner=ACCOUNT_ID)
        for _ in range(6):
            response = client.get_object(**target)
            state = json.loads(response["Body"].read())
            update(state)
            try:
                client.put_object(**target, Body=json.dumps(state).encode(), ContentType="application/json",
                                  IfMatch=response["ETag"])
                return
            except ClientError as error:
                # 잔액 경합만 재계산한다. 모델 호출이나 결과가 불분명한 쓰기는 재시도하지 않는다.
                if error.response["ResponseMetadata"]["HTTPStatusCode"] not in (409, 412):
                    raise
    except GenerationPaused:
        raise
    except Exception:
        raise GenerationPaused("비용 원장 확인 실패") from None
    raise GenerationPaused("비용 원장 동시 갱신 충돌")


def reserve(amount, purpose, *, optional=False):
    if not _amount(amount):
        raise GenerationPaused("호출 예상액 누락")
    key = uuid.uuid4().hex
    day = today()
    stamp = day.isoformat()

    def book(state):
        # 새 태스크가 먼저 실행되더라도 날짜 변경과 새 예약은 같은 조건부 쓰기로 처리한다.
        weekly, monthly = balances(state, day)
        if state["as_of_kst"] != stamp:
            state["week_other"], state["month_other"] = allocation(state, day)
            state["as_of_kst"] = stamp
        if weekly + amount > WEEK or monthly + amount > MONTH:
            raise GenerationPaused("주 100달러 또는 월 400달러 예산 초과 예상")
        if optional and weekly + amount > REVIEW:
            raise GenerationPaused("주 90달러 도달 예상으로 선택 작업 보류")
        state["pending"][key] = dict(date=stamp, amount=amount, purpose=purpose)
    _change(book)
    if today() != day:
        raise GenerationPaused("비용 기준일 전환 중")

    def settle(actual):
        if not _amount(actual):
            raise GenerationPaused("사용량 미확인")
        def record(state):
            if state["pending"].pop(key) != dict(date=stamp, amount=amount, purpose=purpose):
                raise GenerationPaused("비용 예약 불일치")
            state["days"][stamp] = _amount(state["days"].get(stamp, 0)) + actual
            if actual > amount:
                state["as_of_kst"] = "REVIEW"
        _change(record)
        if actual > amount:
            raise GenerationPaused("예약액 초과로 추가 생성 중지")
    return settle


def reserve_text(model, inputs, max_tokens):
    # 검증되지 않은 환경변수 ARN이 저가 프로필로 계산되는 것을 막는다.
    family = next((alias.split("_")[-1] for alias, (region, ident, _) in PROFILES.items()
                   if model == f"arn:aws:bedrock:{region}:{ACCOUNT_ID}:application-inference-profile/{ident}"), None)
    if family not in RATES:
        raise GenerationPaused("모델 프로필 단가 미확인")
    rates = RATES[family]
    # 전체 UTF-8 바이트에 메시지 여유분과 전량 캐시 쓰기 단가를 적용해 선점한다.
    size = sum(len((v or "").encode("utf-8")) for v in inputs) + 512
    maximum = (size * max(rates[0], rates[3]) + _amount(max_tokens) * rates[1] + 99) // 100
    settle = reserve(maximum, family)

    def finish(usage):
        if not all(k in usage for k in FIELDS[:2]):
            raise GenerationPaused("Bedrock 사용량 미확인")
        cost = sum(rate * _amount(usage.get(field, 0)) for rate, field in zip(rates, FIELDS))
        settle((cost + 99) // 100)
    return finish


def reserve_voice(*, optional):
    # Gemini 3.8 Flash TTS 유료 단가. 최대 입력 8192, 출력 16384 토큰을 먼저 잡는다.
    settle = reserve(8192 + 16384 * 18, "gemini-3.8-flash-tts", optional=optional)

    def finish(usage):
        # 사용량이 없으면 예약액 전부를 유지한다. 음성 재요청은 하지 않는다.
        if not usage or not all(k in usage for k in ("promptTokenCount", "candidatesTokenCount")):
            settle(8192 + 16384 * 18)
            return
        inputs = _amount(usage["promptTokenCount"])
        outputs = max(_amount(usage["candidatesTokenCount"]), _amount(usage.get("totalTokenCount", 0)) - inputs)
        settle(inputs + 18 * outputs)
    return finish

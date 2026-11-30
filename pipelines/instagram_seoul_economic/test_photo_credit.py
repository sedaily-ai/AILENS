"""photo_credit 시험 — python -m pytest pipelines/instagram_seoul_economic/test_photo_credit.py (boto3·Pillow 필요)."""
import importlib.util
import os
from pathlib import Path

import pytest

os.environ.setdefault("MODEL_ID", "test")
os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")
_spec = importlib.util.spec_from_file_location("se_lambda", Path(__file__).parent / "lambda_function.py")
se = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(se)


@pytest.mark.parametrize("caption, want", [
    ("정청래 더불어민주당 대표와 최민희 수석 최고위원이 27일 국회에서 열린 최고위원회의에 참석해 있다. 오승현 기자 2026.11.27", "사진=오승현 기자"),
    ("젠슨 황 엔비디아 CEO가 발언하고 있다. AP연합뉴스", "사진=AP연합뉴스"),
    ("서울 여의도 증권가 모습. 연합뉴스", "사진=연합뉴스"),
    ("이억원 금융위원장이 발언하고 있다. 뉴스1", "사진=뉴스1"),
    ("국회 본회의장 모습. 뉴시스 2026.11.30", "사진=뉴시스"),
    ("K-AI 얼라이언스 밋업 현장. 사진 제공=SK그룹", "사진=SK그룹"),
    ("주행 시험장 전경. 사진제공=/현대차그룹", "사진=현대차그룹"),
    ("캘리포니아 주행 시험장 전경 /현대차그룹", "사진=현대차그룹"),
    ("행사 모습. 2026.11.27", ""),
    ("행사 모습. 27일", ""),
    ("", ""),
])
def test_photo_credit(caption, want):
    assert se.photo_credit(caption) == want

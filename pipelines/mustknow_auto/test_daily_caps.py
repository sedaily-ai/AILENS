"""일반 필수뉴스 하루 상한 기본값 시험 — 2026-12-07 발행량 축소(지면 16건만 유지).

run.py 는 boto3·Bedrock 모듈을 가져오므로 통째로 불러오지 않고, 상한 대입문만 꺼내 환경변수 값별로 실행한다.
"""
import ast
from pathlib import Path


def _eval_general_cap(env: dict[str, str]) -> int:
    source = (Path(__file__).parent / "run.py").read_text(encoding="utf-8")
    tree = ast.parse(source)
    node = next(
        n for n in tree.body
        if isinstance(n, ast.Assign) and any(getattr(t, "id", "") == "_GENERAL_DAILY_CAP" for t in n.targets)
    )
    module = ast.Module(body=[node], type_ignores=[])
    ns = {"os": type("FakeOs", (), {"environ": env})}
    exec(compile(module, "run.py", "exec"), ns)
    return ns["_GENERAL_DAILY_CAP"]


def test_general_cap_defaults_to_zero():
    assert _eval_general_cap({}) == 0


def test_general_cap_can_be_restored_by_env():
    assert _eval_general_cap({"MUSTKNOW_GENERAL_DAILY_CAP": "20"}) == 20


def test_empty_env_value_means_zero():
    assert _eval_general_cap({"MUSTKNOW_GENERAL_DAILY_CAP": ""}) == 0


def test_tab_cap_is_four_so_paper_total_is_sixteen():
    source = (Path(__file__).parent / "run.py").read_text(encoding="utf-8")
    assert "_TAB_CAP = 4" in source
    # 전체 + 증권·산업·시그널 = 4탭, 탭당 4건 = 16건
    assert '_TAB_NAMES = ("증권", "산업", "시그널")' in source

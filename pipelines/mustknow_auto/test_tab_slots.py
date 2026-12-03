import ast
from pathlib import Path


def _load_fills_tab_slot():
    source = (Path(__file__).parent / "run.py").read_text(encoding="utf-8")
    tree = ast.parse(source)
    fn = next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == "_fills_tab_slot")
    module = ast.Module(body=[fn], type_ignores=[])
    ns = {}
    exec(compile(module, str(Path(__file__).parent / "run.py"), "exec"), ns)
    return ns["_fills_tab_slot"]


def test_failed_generation_does_not_fill_section_slot():
    fills = _load_fills_tab_slot()
    assert fills("failed") is False


def test_published_or_existing_article_fills_section_slot():
    fills = _load_fills_tab_slot()
    assert fills("published") is True
    assert fills("published_no_video") is True
    assert fills("skipped_duplicate") is True

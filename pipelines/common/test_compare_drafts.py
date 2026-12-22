import json
import subprocess
import sys
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[1] / "letters" / "compare_drafts.py"
DRAFT = """[제목] 지역 제한 논의
[리드] 첫 진료는 주소지와 같은 지역에서 받습니다.
◾ 처방 기간 제한
업계는 서비스 축소를 우려했습니다.
◾ 투표: 질문
① 가 ② 나 ③ 다
[핵심 요약]
- 정부는 <script>개정안</script> 관련 회의를 제안했습니다."""
SOURCE = "정부가 회의를 제안했다. 개정안은 지역을 제한한다. 업계는 서비스 축소를 우려했다."


def write(folder, draft=DRAFT, key="a", source=SOURCE):
    (folder / key).mkdir(parents=True, exist_ok=True)
    (folder / key / "레터.md").write_text(draft)
    (folder / (key + ".txt")).write_text(source)


def run(root, *args):
    return subprocess.run([sys.executable, str(SCRIPT), str(root / "old"), str(root / "new"),
                           "--out", str(root / "report"), *args], capture_output=True, text=True)


@pytest.mark.parametrize("bad", ["empty", "different", "missing", "extra"])
def test_mismatched_samples_fail(tmp_path, bad):
    write(tmp_path / "old")
    new = tmp_path / "new"
    write(new, "" if bad == "empty" else DRAFT, source="바뀐 원문" if bad == "different" else SOURCE)
    if bad == "extra":
        write(new, key="b")
    if bad == "missing":
        (new / "a.txt").unlink()
    result = run(tmp_path)
    assert result.returncode == 2 and "error:" in result.stderr
    assert not (tmp_path / "report").exists()


def test_compare_same_source_and_usage(tmp_path):
    write(tmp_path / "old")
    write(tmp_path / "old", key="b")
    write(tmp_path / "new")
    (tmp_path / "new/a.txt").rename(tmp_path / "new/a_article.txt")
    usage = "[bedrock usage] model=x in=100 out=50 cacheRead=10 cacheWrite=0\n"
    (tmp_path / "new.log").write_text(
        "[a] 레터 생성 중...\n" + usage + "[a] 레터 생성 중... (재작성 1/1)\n" + usage +
        "[a] 완료 — draft · 소요 130ms\n")
    result = run(tmp_path, "--id", "a", "--fail-on-new-error")
    assert result.returncode == 0, result.stderr
    rows = json.loads((tmp_path / "report/comparison.json").read_text())["runs"]
    assert rows[0]["articles"]["a"]["usage"] is None
    row = rows[1]["articles"]["a"]
    assert row["new_errors"] == row["resolved_errors"] == []
    assert row["usage"] == dict(input=200, output=100, calls=2, cache_read=20, cache_write=0, elapsed_ms=130)
    assert "&lt;script&gt;" in (tmp_path / "report/comparison.html").read_text()


def test_new_error_not_hidden_by_equal_total(tmp_path):
    bad = DRAFT.replace("업계는", "업계는 999조 원을 투자하고")
    for folder, a, b in (("old", DRAFT, bad), ("new", bad, DRAFT)):
        write(tmp_path / folder, a)
        write(tmp_path / folder, b, key="b")
    result = run(tmp_path, "--fail-on-new-error")
    assert result.returncode == 1, result.stderr
    rows = json.loads((tmp_path / "report/comparison.json").read_text())["runs"][-1]["articles"]
    assert rows["a"]["new_errors"] and rows["b"]["resolved_errors"]


def test_fixed_article_suites(tmp_path):
    from publishing import compose_article_text, letter_source

    fixture = SCRIPT.parents[1] / "video/eval/ai-lens-video-golden-set-v1.jsonl"
    for line in fixture.read_text().splitlines():
        case = json.loads(line)
        article = dict(title=case["headline"], content=case["source_text"], report_date=case["published_at"][:10])
        for folder in ("old", "new"):
            write(tmp_path / folder, key=case["id"], source=letter_source(article, compose_article_text(article)))
    for name, count in (("core", 2), ("expanded", 4)):
        result = run(tmp_path, "--suite", name)
        assert result.returncode == 0, result.stderr
        report = json.loads((tmp_path / "report/comparison.json").read_text())
        assert len(report["cases"]) == count
        assert report["cases"].keys() == report["source_sha256"].keys()
    for folder in ("old", "new"):
        (tmp_path / folder / "vid-20261220-01-policy.txt").write_text(SOURCE)
    result = run(tmp_path, "--suite", "expanded")
    assert result.returncode == 2 and "원문 불일치" in result.stderr


def test_adjacent_overlap_is_visible_but_escaped(tmp_path):
    repeated = DRAFT.replace("업계는 서비스 축소를 우려했습니다.", "첫 진료는 주소지와 같은 지역에서 받습니다. <img>")
    write(tmp_path / "old")
    write(tmp_path / "new", repeated)
    result = run(tmp_path)
    assert result.returncode == 0, result.stderr
    html = (tmp_path / "report/comparison.html").read_text()
    assert "<mark>첫 진료는 주소지와 같은 지역에서 받습니다</mark>" in html
    assert "&lt;img&gt;" in html and "<img>" not in html

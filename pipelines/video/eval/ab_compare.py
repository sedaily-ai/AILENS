"""2층 사람 블라인드 A/B 비교 출력(HTML). 1층 가드를 통과한 두 각본만 올린다.

    python3 ab_compare.py --case vid-20261220-01-policy \
        --a fixtures/policy_hamnida.json --tone-a hamnida \
        --b fixtures/policy_haeyo.json   --tone-b haeyo --out ab_policy_tone.html
어느 쪽이 A인지는 무작위(--seed로 고정)이고, 판정 버튼을 누르기 전에는 정체를 화면에 보이지 않는다.
귀로 듣는 판정을 돕기 위해 브라우저 한국어 음성으로 읽어 주는 버튼을 둔다(비용 0원, 실제 TTS 음색과 다름).
"""
from __future__ import annotations

import argparse
import html
import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from video_script_guard import check_script, load_case, passed, summarize, _caption_text  # noqa: E402


def _panel(tag: str, script: dict) -> str:
    rows = []
    for i, c in enumerate(script["cuts"], 1):
        rows.append(f'<div class=cut><span class=n>{i}</span><span class=lab>{html.escape(_caption_text(c.get("caption")))}</span>'
                    f'<div class=t>{html.escape(c.get("narration",""))}</div></div>')
    speak = " ".join(c.get("narration", "") for c in script["cuts"])
    return (f'<section><h2>{tag}</h2><button onclick="speak(\'{tag}\')">읽어 주기(브라우저 음성)</button>'
            f'<button onclick="speechSynthesis.cancel()">정지</button>{"".join(rows)}'
            f'<textarea id="sp{tag}" hidden>{html.escape(speak)}</textarea></section>')


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--case", required=True)
    ap.add_argument("--a", required=True); ap.add_argument("--b", required=True)
    ap.add_argument("--tone-a", default="hamnida"); ap.add_argument("--tone-b", default="hamnida")
    ap.add_argument("--seed", type=int); ap.add_argument("--out", required=True)
    a = ap.parse_args()
    case = load_case(a.case)
    ver = []
    for name, path, tone in (("A", a.a, a.tone_a), ("B", a.b, a.tone_b)):
        s = json.loads(Path(path).read_text(encoding="utf-8"))
        res = check_script(s, tone=tone, case=case)
        print(f"[{name}] {path}\n{summarize(res)}")
        if not passed(res):
            raise SystemExit(f"{name}안이 1층 가드를 통과하지 못해 A/B에 올리지 않음")
        ver.append({"src": name, "path": path, "tone": tone, "script": s, "warn": [r for r in res if r["level"] in ("WARN",)]})
    rnd = random.Random(a.seed)
    order = [0, 1]; rnd.shuffle(order)
    shown = [ver[order[0]], ver[order[1]]]
    tags = ["가", "나"]
    facts = "".join(f'<li{" class=hold" if f.get("status")=="hold" else ""}>{html.escape(f["fact"])} <small>({html.escape(f["attribution"])})'
                    f'{" · 보류" if f.get("status")=="hold" else ""}{" · 전망/주장 표기 필요" if f["must_hedge"] else ""}</small></li>' for f in case["required_facts"])
    nots = "".join(f"<li>{html.escape(x)}</li>" for x in case["must_not_state"])
    mapping = json.dumps({tags[i]: {"id": shown[i]["src"], "path": shown[i]["path"], "tone": shown[i]["tone"]} for i in (0, 1)}, ensure_ascii=False)
    doc = f'''<!doctype html><meta charset=utf-8><title>A/B — {html.escape(case["id"])}</title>
<style>body{{font-family:-apple-system,"Apple SD Gothic Neo",sans-serif;margin:24px;background:#f6f7fa;color:#1c2333}}
h1{{font-size:20px}}.cols{{display:flex;gap:18px}}section{{flex:1;background:#fff;border:1px solid #d9deea;border-radius:10px;padding:16px}}
h2{{margin:0 0 8px}}.cut{{margin:10px 0;padding-bottom:8px;border-bottom:1px dashed #e3e7f0}}.n{{display:inline-block;width:20px;color:#8a93a8}}
.lab{{background:#1c2333;color:#fff;border-radius:4px;padding:1px 8px;font-size:12px}}.t{{margin-top:4px;line-height:1.6}}
button{{margin:0 6px 8px 0;padding:6px 10px}}details{{background:#fff;border:1px solid #d9deea;border-radius:10px;padding:10px 16px;margin:14px 0}}
.hold{{color:#999}}.form{{background:#fff;border:1px solid #d9deea;border-radius:10px;padding:16px;margin-top:16px}}.q{{margin:10px 0}}</style>
<h1>블라인드 A/B — {html.escape(case["headline"])}</h1>
<p>두 각본은 같은 기사로 만들었고 1층 자동 가드를 둘 다 통과했습니다. 귀로 들었을 때 어느 쪽이 자연스럽고 끝까지 보게 될지 판정해 주세요.</p>
<details><summary>기사 사실 체크리스트(참고)</summary><ul>{facts}</ul><b>쓰면 안 되는 것</b><ul>{nots}</ul></details>
<div class=cols>{_panel("가", shown[0]["script"])}{_panel("나", shown[1]["script"])}</div>
<div class=form>
<div class=q>1. 귀로 들었을 때 더 자연스러운 쪽: <label><input type=radio name=q1 value=가>가</label> <label><input type=radio name=q1 value=나>나</label> <label><input type=radio name=q1 value=same>차이 없음</label></div>
<div class=q>2. 끝까지 보게 될 것 같은 쪽: <label><input type=radio name=q2 value=가>가</label> <label><input type=radio name=q2 value=나>나</label> <label><input type=radio name=q2 value=same>차이 없음</label></div>
<div class=q>3. 사실·귀속에 문제가 있어 보이는 쪽(복수 선택): <label><input type=checkbox name=q3 value=가>가</label> <label><input type=checkbox name=q3 value=나>나</label></div>
<div class=q>메모: <input id=memo size=70></div>
<button onclick="done()">판정 확정(정체 공개)</button><pre id=out></pre></div>
<script>
const MAP={mapping};
function speak(t){{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(document.getElementById('sp'+t).value);u.lang='ko-KR';u.rate=1.0;speechSynthesis.speak(u)}}
function val(n){{const e=document.querySelector('input[name='+n+']:checked');return e?e.value:null}}
function done(){{const r={{case:{json.dumps(case["id"])},q1:val('q1'),q2:val('q2'),q3:[...document.querySelectorAll('input[name=q3]:checked')].map(e=>e.value),memo:document.getElementById('memo').value,map:MAP}};
r.winner_q1=r.q1&&MAP[r.q1]?MAP[r.q1].id:r.q1;r.winner_q2=r.q2&&MAP[r.q2]?MAP[r.q2].id:r.q2;
document.getElementById('out').textContent=JSON.stringify(r,null,1);navigator.clipboard&&navigator.clipboard.writeText(JSON.stringify(r))}}
</script>'''
    Path(a.out).write_text(doc, encoding="utf-8")
    print("저장:", a.out)


if __name__ == "__main__":
    main()

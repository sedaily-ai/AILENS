"""블라인드 LLM 심사. 사용: python judge.py <claude|gpt>  → judge_<who>.json
결과물마다 모델명을 숨기고 [지침]+[원문]+[결과물]만 준다. 지침은 system(캐시)로 고정."""
import json, os, re, sys, time, random
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import boto3

who = sys.argv[1]
BASE = Path(__file__).parent
GUIDES = {f: (BASE / "guides" / f"{g}.md").read_text() for f, g in
          (("letter", "letters"), ("podcast", "podcast"), ("webtoon", "webtoon"), ("video", "video"))}
FMT_KO = {"letter": "뉴스레터", "podcast": "1분 팟캐스트 대본", "webtoon": "8컷 웹툰 각본(JSON)", "video": "숏폼 영상 대본(JSON)"}
PATHS = {"letter": "letter/{k}/레터.md", "podcast": "podcast/{k}/대본.md", "webtoon": "webtoon/{k}/1_script.json", "video": "video/{k}/script.json"}
CLAUDE_ARN = "arn:aws:bedrock:us-east-1:887078546492:application-inference-profile/3fncbnohw4z3"  # lens-eval-opus-5-5
GPT_MODEL = "gpt-6.3-astra"

RUBRIC = """너는 서울경제신문 AI LENS의 깐깐한 편집 데스크다. 아래 [제작 지침]으로 만든 {fmt} 결과물 하나를 심사한다.
누가 만들었는지는 알려주지 않는다. 지침과 원문만 기준으로 채점한다.

채점(각 1~10 정수):
- compliance(지침 준수): 형식·구성 순서·분량·문체·금지 규칙을 지켰는가. 10=완전 준수, 8=사소한 위반 1~2개, 6=눈에 띄는 위반 여러 개, 4=핵심 규칙 위반, 2=지침과 거의 무관.
- accuracy(사실 정확도): 원문과 대조해 수치·날짜·주체·인과가 맞는가. 원문에 없는 사실이나 계산이 있으면 6 이하, 틀린 수치·날짜·주체가 있으면 4 이하.
- writing(글의 완성도): 한국어 자연스러움, 독자가 이해하기 쉬운가, 이 포맷답게 흥미로운가.
- overall(종합): 발행 데스크로서 그대로 내보낼 만한가. 9~10=그대로 발행, 7~8=가벼운 손질 후 발행, 5~6=상당한 수정 필요, 4 이하=발행 불가.

반드시 JSON 하나만 출력한다:
{{"compliance":n,"accuracy":n,"writing":n,"overall":n,"violations":["지침 위반, 짧게, 최대 5개"],"factual_errors":["사실 오류, 짧게, 최대 5개"]}}

[제작 지침]
{guide}"""


def slim(obj):
    """JSON 결과물에서 영어 이미지 프롬프트는 앞부분만 남긴다(심사 비용 절감, 텍스트 품질 위주)."""
    if isinstance(obj, dict):
        return {k: (v[:200] + "…" if k in ("image_prompt", "negative_prompt") and isinstance(v, str) else slim(v)) for k, v in obj.items()}
    if isinstance(obj, list):
        return [slim(v) for v in obj]
    return obj


def output_text(p: Path) -> str:
    t = p.read_text()
    if p.suffix == ".json":
        t = json.dumps(slim(json.loads(t)), ensure_ascii=False)
    return t


def parse(raw: str) -> dict:
    m = re.search(r"\{.*\}", raw, re.S)
    return json.loads(m.group(0))


_br = boto3.client("bedrock-runtime", region_name="us-east-1")
_oa = None
if who == "gpt":
    from openai import OpenAI
    k = json.loads(boto3.client("secretsmanager", region_name="us-east-1").get_secret_value(
        SecretId="ai-labs/openai-webtoon-image")["SecretString"])["OPENAI_API_KEY"]
    _oa = OpenAI(api_key=k, timeout=300, max_retries=3)


def ask(system: str, user: str) -> tuple[dict, dict]:
    if who == "claude":
        r = _br.converse(modelId=CLAUDE_ARN, system=[{"text": system}, {"cachePoint": {"type": "default"}}],
                         messages=[{"role": "user", "content": [{"text": user}]}],
                         inferenceConfig={"maxTokens": 8000}, additionalModelRequestFields={"thinking": {"type": "adaptive"}, "output_config": {"effort": "medium"}})
        txt = "".join(b.get("text", "") for b in r["output"]["message"]["content"])
        return parse(txt), r.get("usage", {})
    r = _oa.responses.create(model=GPT_MODEL, instructions=system, input=user, max_output_tokens=4000,
                             reasoning={"effort": "medium"})
    return parse(r.output_text), r.usage.model_dump()


jobs = []
for vdir in sorted((BASE / "out").iterdir()):
    if not vdir.is_dir():
        continue
    for fmt, pat in PATHS.items():
        for art in sorted((BASE / "articles").glob("*_article.txt")):
            k = art.name.split("_")[0]
            p = vdir / pat.format(k=k)
            if p.exists():
                jobs.append((vdir.name, fmt, k, p, art))
random.Random(7).shuffle(jobs)  # 모델 순서가 심사 순서에 드러나지 않게


def run(j):
    model, fmt, k, p, art = j
    system = RUBRIC.format(fmt=FMT_KO[fmt], guide=GUIDES[fmt])
    user = f"[원문 기사]\n{art.read_text()}\n\n[심사할 결과물]\n{output_text(p)}"
    for attempt in range(3):
        try:
            res, usage = ask(system, user)
            return {"model": model, "fmt": fmt, "key": k, **res, "usage": usage}
        except Exception as e:  # noqa: BLE001
            err = f"{type(e).__name__}: {str(e)[:200]}"
            time.sleep(5 * (attempt + 1))
    return {"model": model, "fmt": fmt, "key": k, "error": err}


with ThreadPoolExecutor(max_workers=8) as ex:
    results = list(ex.map(run, jobs))
(BASE / f"judge_{who}.json").write_text(json.dumps(results, ensure_ascii=False, indent=1))
print("DONE", who, len(results), sum(1 for r in results if "error" in r), "errors")

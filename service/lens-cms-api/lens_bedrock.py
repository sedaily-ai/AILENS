"""AI LENS 대화·보고서가 쓰는 Bedrock 호출 — 비용태깅 규칙에 따라 application inference profile ARN 으로만 호출한다.

베어 모델 ID(us.anthropic.*)를 넣지 않는다(태그가 붙을 자리가 없어 미지정 비용으로 샌다 — docs/architecture/비용태깅_규칙.md).
프로필 ARN 정본은 pipelines/common/bedrock_models.py(`lens_chat_haiku55`, `lens_report_haiku55`)이며, 이 서버는 해당 폴더를
배포 묶음에 싣지 않으므로 환경변수로 덮어쓸 수 있게 하고 기본값만 같은 값으로 둔다.
"""
import json
import os

_ACCOUNT = "887078546492"
CHAT_MODEL_ID = os.environ.get("LENS_CHAT_MODEL_ID", f"arn:aws:bedrock:us-east-1:{_ACCOUNT}:application-inference-profile/5mw8b0tgwzyi")
REPORT_MODEL_ID = os.environ.get("LENS_REPORT_MODEL_ID", f"arn:aws:bedrock:us-east-1:{_ACCOUNT}:application-inference-profile/6r7eyzhgnkg1")

_client = None


def _get_client():
    global _client
    if _client is None:
        import boto3  # 늦게 불러온다 — 단위 테스트에서는 필요 없다
        _client = boto3.client("bedrock-runtime", region_name="us-east-1")
    return _client


def invoke(model_id: str, system: str, messages: list, max_tokens: int) -> str:
    resp = _get_client().invoke_model(
        modelId=model_id,
        contentType="application/json",
        accept="application/json",
        body=json.dumps({"anthropic_version": "bedrock-2023-05-31", "max_tokens": max_tokens, "system": system, "messages": messages}),
    )
    body = json.loads(resp["body"].read())
    return "".join(b.get("text", "") for b in body.get("content", []) if b.get("type") == "text")

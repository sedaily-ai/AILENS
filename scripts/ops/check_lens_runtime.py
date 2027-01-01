"""유료 호출 재개 전 운영 메타데이터와 역할 정책만 검사한다. JSON에 식별자와 환경변수를 출력하지 않는다."""
import json
from pathlib import Path
import re
import sys

import boto3
from botocore.exceptions import BotoCoreError, ClientError

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "pipelines/common"))
import generation_budget as budget  # noqa: E402


def assignments(path):
    return dict(re.findall(r'^([A-Z_]+)="([^"]+)"$', (ROOT / path).read_text(), re.M))


def simulate(iam, role, resource, actions, match=False):
    context = []
    if match:
        context.append(dict(ContextKeyName="s3:if-match", ContextKeyValues=['"etag"'],
                            ContextKeyType="string"))
    response = iam.simulate_principal_policy(
        PolicySourceArn=role, ResourceArns=[resource], ActionNames=actions, ContextEntries=context)
    decisions = {row["EvalActionName"].lower(): row["EvalDecision"]
                 for row in response["EvaluationResults"]}
    if response.get("IsTruncated") or set(decisions) != {a.lower() for a in actions}:
        raise ValueError("incomplete simulation")
    return [decisions[a.lower()] == "allowed" for a in actions]


def permissions(iam, role, obj, secret, voice):
    read, overwrite, delete = simulate(
        iam, role, obj, ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"])
    conditional, = simulate(iam, role, obj, ["s3:PutObject"], match=True)
    access, = simulate(iam, role, secret, ["secretsmanager:GetSecretValue"])
    return dict(read=read, conditional_write=conditional, unconditional_write_blocked=not overwrite,
                delete_blocked=not delete, voice_access_matches=access == voice)


def storage(s3, bucket, owner, region):
    args = dict(Bucket=bucket, ExpectedBucketOwner=owner)
    location = s3.get_bucket_location(**args).get("LocationConstraint") or "us-east-1"
    block = s3.get_public_access_block(**args)["PublicAccessBlockConfiguration"]
    private = all(block.get(key) is True for key in (
        "BlockPublicAcls", "IgnorePublicAcls", "BlockPublicPolicy", "RestrictPublicBuckets"))
    try:
        head = s3.head_object(Key=budget.KEY, **args)
        exists = bool(head.get("ETag") and head["ContentLength"] > 0)
    except ClientError as error:
        if error.response["Error"]["Code"] not in ("404", "NoSuchKey", "NotFound"):
            raise
        exists = False
    return dict(region_matches=location == region, public_access_blocked=private, ledger_present=exists)


def workload(session, name):
    if name == "admin":
        function = assignments("services/admin-api/deploy-admin-api.sh")["FUNCTION_NAME"]
        config = session.client("lambda").get_function_configuration(FunctionName=function)
        if "Error" in config.get("Environment", {}):
            raise ValueError("unreadable environment")
        return config["Role"], config.get("Environment", {}).get("Variables", {}), {}, {}
    family = json.loads((ROOT / f"pipelines/{name}_auto/taskdef.json").read_text())["family"]
    rule = family + ("-6x-daily" if name == "mustknow" else "-daily")
    events = session.client("events")
    state = events.describe_rule(Name=rule)["State"]
    targets = events.list_targets_by_rule(Rule=rule)
    target, = targets["Targets"]
    definition = target["EcsParameters"]["TaskDefinitionArn"]
    ecs = session.client("ecs")
    task = ecs.describe_task_definition(taskDefinition=definition)["taskDefinition"]
    if targets.get("NextToken") or task["family"] != family:
        raise ValueError("unexpected event target")
    container, = task["containerDefinitions"]
    env = {item["name"]: item["value"] for item in container.get("environment", [])}
    checks = dict(no_retries=target.get("RetryPolicy", {}).get("MaximumRetryAttempts") == 0,
                  no_overrides=not any(k in target for k in ("Input", "InputPath", "InputTransformer")))
    if name != "issueletter":
        running = ecs.list_tasks(cluster=target["Arn"], family=family, desiredStatus="RUNNING")
        checks.update(paused=state == "DISABLED", idle=not running["taskArns"],
                      quiz=env.get("VIDEO_MODE") == "quiz")
    return task["taskRoleArn"], env, checks, dict(rule=state)


def inspect(session, config):
    account = config["AWS_ACCOUNT_ID"]
    if not (session.client("sts").get_caller_identity()["Account"] == account == budget.ACCOUNT_ID):
        raise ValueError("account mismatch")
    bucket = config["CMS_RELEASE_BUCKET"]
    obj = f"arn:aws:s3:::{bucket}/{budget.KEY}"
    secret = session.client("secretsmanager").describe_secret(SecretId=config["PODCAST_GOOGLE_SECRET_ID"])
    checks = storage(session.client("s3"), bucket, account, config["AWS_REGION"])
    checks["secret_current"] = not secret.get("DeletedDate") and any(
        "AWSCURRENT" in stages for stages in secret.get("VersionIdsToStages", {}).values())
    checks["secret_tag"] = any(t["Key"] == "Service" and t["Value"] == config["LENS_SERVICE_TAG"]
                               for t in secret.get("Tags", []))
    result = {"shared": checks}
    iam = session.client("iam")
    for name in ("frontpage", "mustknow", "issueletter", "admin"):
        try:
            role, env, status, details = workload(session, name)
            status.update(bucket_matches=env.get("LENS_BUDGET_BUCKET") == bucket,
                          voice_paused=env.get("PODCAST_GOOGLE_TTS_ENABLED") != "1")
            status.update(permissions(iam, role, obj, secret["ARN"], name != "issueletter"))
            result[name] = {"checks": status, **details}
        except (BotoCoreError, ClientError, ValueError, KeyError) as error:
            result[name] = {"checks": {"verified": False}, "error": type(error).__name__}
    result["checks_passed"] = all(checks.values()) and all(
        all(row["checks"].values()) for name, row in result.items() if name != "shared")
    return result


if __name__ == "__main__":
    try:
        config = assignments("config/resources.env")
        printout = inspect(boto3.Session(region_name=config["AWS_REGION"]), config)
    except (BotoCoreError, ClientError, ValueError, KeyError) as error:
        printout = {"checks_passed": False, "error": type(error).__name__}
    print(json.dumps(printout, indent=2))
    sys.exit(0 if printout["checks_passed"] else 1)

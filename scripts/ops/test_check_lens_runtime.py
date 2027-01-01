import json
from unittest.mock import Mock

import pytest
from botocore.exceptions import ClientError

import check_lens_runtime as runtime


def simulate(**kwargs):
    actions = kwargs["ActionNames"]
    allow = {"s3:GetObject", "secretsmanager:GetSecretValue"}
    if kwargs["ContextEntries"]:
        assert kwargs["ContextEntries"][0]["ContextKeyName"] == "s3:if-match"
        allow.add("s3:PutObject")
    return {"EvaluationResults": [
        {"EvalActionName": a, "EvalDecision": "allowed" if a in allow else "implicitDeny"}
        for a in reversed(actions)]}


def test_policy_distinguishes_conditional_write_and_voice():
    iam = Mock()
    iam.simulate_principal_policy.side_effect = simulate
    assert all(runtime.permissions(iam, "role", "obj", "secret", True).values())
    assert not runtime.permissions(iam, "role", "obj", "secret", False)["voice_access_matches"]


def test_excess_permissions_and_incomplete_results():
    iam = Mock()
    iam.simulate_principal_policy.side_effect = lambda **kw: simulate(**{
        **kw, "ContextEntries": [{"ContextKeyName": "s3:if-match"}]})
    assert not runtime.permissions(iam, "role", "obj", "secret", True)["unconditional_write_blocked"]
    iam.simulate_principal_policy.side_effect = None
    iam.simulate_principal_policy.return_value = {"EvaluationResults": []}
    with pytest.raises(ValueError):
        runtime.permissions(iam, "role", "obj", "secret", True)


@pytest.mark.parametrize("code", ["404", "403"])
def test_missing_or_unreadable_object(code):
    s3 = Mock()
    s3.get_bucket_location.return_value = {"LocationConstraint": "region"}
    s3.get_public_access_block.return_value = {"PublicAccessBlockConfiguration": {}}
    s3.head_object.side_effect = ClientError({"Error": {"Code": code}}, "HeadObject")
    if code == "403":
        with pytest.raises(ClientError):
            runtime.storage(s3, "bucket", "owner", "region")
    else:
        assert not runtime.storage(s3, "bucket", "owner", "region")["ledger_present"]
    s3.get_object.assert_not_called()
    s3.put_object.assert_not_called()


def test_account_mismatch_stops_before_inspection():
    session = Mock()
    session.client.return_value.get_caller_identity.return_value = {"Account": "other"}
    with pytest.raises(ValueError):
        runtime.inspect(session, {"AWS_ACCOUNT_ID": runtime.budget.ACCOUNT_ID})
    session.client.assert_called_once_with("sts")


def test_live_target_revision_retry_and_overrides():
    aws = Mock()
    events, ecs = Mock(), Mock()
    aws.client.side_effect = {"events": events, "ecs": ecs}.__getitem__
    events.describe_rule.return_value = {"State": "DISABLED"}
    target = {"EcsParameters": {"TaskDefinitionArn": "pinned:2"}, "Arn": "cluster", "Input": "{}"}
    events.list_targets_by_rule.return_value = {"Targets": [target]}
    directory = runtime.ROOT / "pipelines/frontpage_auto"
    task = json.loads((directory / "taskdef.json").read_text())
    ecs.describe_task_definition.return_value = {"taskDefinition": task}
    ecs.list_tasks.return_value = {"taskArns": []}
    _, _, checks, _ = runtime.workload(aws, "frontpage")
    ecs.describe_task_definition.assert_called_once_with(taskDefinition="pinned:2")
    assert checks["paused"] and checks["idle"]
    assert not checks["no_retries"] and not checks["no_overrides"]


def test_metadata_only_redacts_values_and_fails_closed(monkeypatch):
    config = runtime.assignments("config/resources.env")
    assert runtime.assignments("services/admin-api/deploy-admin-api.sh")["FUNCTION_NAME"]
    aws = Mock()
    service = aws.client.return_value
    service.get_caller_identity.return_value = {"Account": runtime.budget.ACCOUNT_ID}
    service.describe_secret.return_value = {
        "ARN": "private-id", "Tags": [{"Key": "Service", "Value": config["LENS_SERVICE_TAG"]}],
        "VersionIdsToStages": {"x": ["AWSCURRENT"]}}
    service.simulate_principal_policy.side_effect = simulate
    monkeypatch.setattr(runtime, "storage", lambda *a: {"ledger_present": True})
    monkeypatch.setattr(runtime, "workload", lambda *_: (
        "private-role", {"LENS_BUDGET_BUCKET": config["CMS_RELEASE_BUCKET"], "OTHER": "sensitive"}, {}, {}))
    report = runtime.inspect(aws, config)
    assert not report["checks_passed"]  # 이슈레터에 음성 권한이 있으면 실패
    assert all(report["admin"]["checks"].values())
    assert not report["issueletter"]["checks"]["voice_access_matches"]
    service.get_secret_value.assert_not_called()
    assert all(value not in json.dumps(report) for value in ("sensitive", "private-role", "private-id"))

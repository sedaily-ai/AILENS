import json
import os
import boto3
from moto import mock_aws
from PIL import Image
import sync_cards as sync


@mock_aws
def test_add_change_and_retain(tmp_path, monkeypatch):
    monkeypatch.setattr(sync, 'STATE', tmp_path)
    monkeypatch.setenv('AWS_ACCOUNT_ID', '123456789012')
    monkeypatch.setenv('TIMEMACHINE_ASSETS_BUCKET', 'private-cards-test')
    s3 = boto3.client('s3',region_name='us-east-1')
    bucket = dict(Bucket='private-cards-test')
    s3.create_bucket(**bucket)
    s3.put_public_access_block(**bucket, PublicAccessBlockConfiguration=dict(
        BlockPublicAcls=True, IgnorePublicAcls=True, BlockPublicPolicy=True, RestrictPublicBuckets=True))
    s3.put_bucket_versioning(**bucket, VersioningConfiguration={'Status':'Enabled'})
    (tmp_path/'2026-12-28-inventory.json').write_text('[]')
    (tmp_path/'hints.json').write_text('{}')
    root = tmp_path/'openai cardnews'
    root.mkdir()
    p = root/'카드.png'
    tokens = []
    for i in (1,2):
        Image.new('RGB',(10,10),(i,0,0)).save(p)
        os.utime(p,(1000+i,1000+i))
        sync.sync(root)
        row, = json.loads(s3.get_object(**bucket,Key=sync.QUEUE)['Body'].read())
        tokens.append(row['token'])
    assert tokens[0] != tokens[1]
    p.unlink()
    sync.sync(root)
    assert len(s3.list_object_versions(**bucket,Prefix=sync.PREFIX)['Versions']) == 2

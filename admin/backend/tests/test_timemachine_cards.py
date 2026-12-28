import io
import json
import boto3
from moto import mock_aws
from PIL import Image
from routes import timemachine_cards as cards


@mock_aws
def test_review_roundtrip(monkeypatch):
    monkeypatch.setattr(cards, 'buckets', lambda: ('private-test','public-test'))
    monkeypatch.setattr(cards.audit, 'log', lambda *args: None)
    s3 = boto3.client('s3', region_name='us-east-1')
    for bucket in cards.buckets():
        s3.create_bucket(Bucket=bucket)
    s3.put_bucket_versioning(Bucket='private-test', VersioningConfiguration={'Status':'Enabled'})
    img = io.BytesIO()
    Image.new('RGB',(8,10)).save(img,'PNG')
    source = dict(Bucket='private-test', Key='originals/openai-cardnews/test.png')
    version = s3.put_object(**source, Body=img.getvalue())['VersionId']
    s3.put_object(**source, Body=b'newer version')
    row = dict(key=source['Key'], version=version, token='test', status='검토 대기')
    s3.put_object(Bucket='private-test', Key='metadata/review/cards.json', Body=json.dumps([row]))
    dest = dict(Bucket='public-test', Key=cards.CATALOG)
    etag = s3.put_object(**dest, Body=b'[]')['ETag']
    page = json.loads(cards.list_cards({}, {}, {})['body'])
    assert page['total'] == 1 and 'key' not in page['cards'][0]
    data = dict(action='publish', token='test', etag=etag, topic='주제', title='제목',
                dateISO='2004-04-26', id='1'*17, text='본문', alt='설명')
    assert cards.decide(data, {}, {})['statusCode'] == 400
    data['verified'] = True
    assert cards.decide(data, {}, {})['statusCode'] == 200
    assert cards.decide(data, {}, {})['statusCode'] == 409
    live = s3.get_object(**dest)
    item, = json.loads(live['Body'].read())
    assert not set(item).intersection({'key','version','status','url'})
    assert cards.decide(dict(action='withdraw', token='test', etag=live['ETag']), {}, {})['statusCode'] == 200
    assert json.loads(s3.get_object(**dest)['Body'].read()) == []
    assert s3.list_objects_v2(Bucket='public-test')['KeyCount'] == 1

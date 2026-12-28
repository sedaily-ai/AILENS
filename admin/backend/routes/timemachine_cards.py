"""Only a reviewed, version-pinned image may be rendered into the CDN bucket."""
import datetime
import io
import json
import re
import uuid
from functools import lru_cache
from pathlib import Path

import boto3
from botocore.exceptions import ClientError
from PIL import Image, ImageOps
from shared import audit, response

PREFIX = 'timemachine-newspaper/cards/'
CATALOG = PREFIX + 'catalog.json'


@lru_cache
def buckets():
    root = Path(__file__).resolve().parents[1]
    config = root / 'card_buckets.env'
    if not config.exists():
        config = root.parents[1] / 'config/resources.env'
    env = dict(line.split('=', 1) for line in config.read_text().splitlines()
               if line.startswith('TIMEMACHINE_') and '=' in line)
    return tuple(env['TIMEMACHINE_' + name + '_BUCKET'].strip('"') for name in ('ASSETS', 'NEWSPAPER'))


def read(s3, bucket, key):
    obj = s3.get_object(Bucket=bucket, Key=key)
    return json.loads(obj['Body'].read()), obj['ETag']


def original(bucket, row):
    if not row['key'].startswith('originals/openai-cardnews/') or not row['version']:
        raise ValueError('invalid source')
    return dict(Bucket=bucket, Key=row['key'], VersionId=row['version'])


def list_cards(body, params, query):
    s3 = boto3.client('s3')
    private, public = buckets()
    queue, _ = read(s3, private, 'metadata/review/cards.json')
    live, etag = read(s3, public, CATALOG)
    published = {card['token']: card for card in live}
    # Keep previously published versions reachable for withdrawal after a local edit.
    rows = live if query.get('live') == '1' else [c for c in queue if c['token'] not in published]
    needle = query.get('q', '').strip().lower()
    if needle:
        rows = [c for c in rows if needle in ' '.join(c.get(k, '') or '' for k in
                ('topic', 'title', 'dateISO', 'source', 'status', 'id')).lower()]
    offset = int(query['offset']) if re.fullmatch(r'\d{1,6}', query.get('offset', '')) else 0
    result = []
    for row in rows[offset:offset+12]:
        if row['token'] in published:
            result.append(dict(row, url='https://ailens.sedaily.ai/' + PREFIX + row['file']))
        else:
            url = s3.generate_presigned_url('get_object', Params=original(private, row), ExpiresIn=900)
            result.append(dict(url=url, **{k: v for k, v in row.items() if k not in ('key', 'version')}))
    return response.ok(dict(cards=result, total=len(rows), etag=etag))


def fields(body):
    result = {}
    for key, limit in dict(topic=32, title=100, text=500, alt=200, dateISO=10, id=17).items():
        value = body.get(key)
        if not isinstance(value, str) or not 0 < len(value.strip()) <= limit:
            raise ValueError(key)
        result[key] = value.strip()
    day = datetime.date.fromisoformat(result['dateISO'])
    if day.isoformat() != result['dateISO'] or day.year < 1960 or day > datetime.date.today():
        raise ValueError('date')
    if not re.fullmatch('[0-9]{17}', result['id']):
        raise ValueError('article')
    return result


def render(s3, private, row):
    obj = s3.get_object(**original(private, row))
    if obj['ContentLength'] > 30_000_000:
        raise ValueError('size')
    with Image.open(io.BytesIO(obj['Body'].read()), formats=['WEBP','JPEG','PNG']) as image:
        if image.width * image.height > 32_000_000:
            raise ValueError('dimensions')
        image.thumbnail((1800, 2400))
        clean = ImageOps.exif_transpose(image).convert('RGB')
        clean.info.clear()
        buf = io.BytesIO()
        clean.save(buf, format='WEBP', quality=90)
        return buf.getvalue()


def decide(body, params, query):
    if not isinstance(body, dict) or body.get('action') not in ('publish', 'withdraw'):
        return response.err('작업을 선택하세요.', 400)
    s3 = boto3.client('s3')
    private, public = buckets()
    live, etag = read(s3, public, CATALOG)
    token = body.get('token')
    prior = next((c for c in live if c['token'] == token), None)
    publish = body['action'] == 'publish'
    if etag != body.get('etag') or bool(prior) == publish:
        return response.err('목록을 새로고침하세요.', 409)
    if publish:
        queue, _ = read(s3, private, 'metadata/review/cards.json')
        row = next((c for c in queue if c['token'] == token), None)
        if not row or body.get('verified') is not True:
            return response.err('최신 이미지와 기사 원문을 확인하세요.', 400)
        try:
            card = fields(body)
            data = render(s3, private, row)
        except (ValueError, OSError, Image.DecompressionBombError):
            return response.err('기사 번호, 날짜, 필수 문구와 이미지 크기를 확인하세요.', 400)
        file = uuid.uuid4().hex + '.webp'
        s3.put_object(Bucket=public, Key=PREFIX+file, Body=data, ContentType='image/webp', CacheControl='max-age=60')
        live.insert(0, dict(card, token=token, file=file))
    else:
        file = prior['file']
        live.remove(prior)
    try:
        s3.put_object(Bucket=public, Key=CATALOG, Body=json.dumps(live, ensure_ascii=False).encode(),
                      IfMatch=etag, ContentType='application/json', CacheControl='max-age=15')
    except ClientError as e:
        if e.response['ResponseMetadata']['HTTPStatusCode'] in (409, 412):
            if publish:
                s3.delete_object(Bucket=public, Key=PREFIX+file)
            return response.err('다른 편집자가 변경했습니다. 새로고침하세요.', 409)
        raise
    audit.log('timemachine-' + body['action'], dict(token=token, file=file))
    if not publish:
        s3.delete_object(Bucket=public, Key=PREFIX+file)
    return response.ok({'ok': True})

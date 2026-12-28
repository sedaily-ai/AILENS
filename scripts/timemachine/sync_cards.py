"""Periodic, additive backup. Bootstrap from the verified initial S3 inventory."""
import base64
import hashlib
import json
import mimetypes
import os
import re
import sys
import time
import unicodedata
from pathlib import Path

import boto3
from botocore.exceptions import ClientError

PREFIX = 'originals/openai-cardnews/'
QUEUE = 'metadata/review/cards.json'
IMAGES = {'.webp', '.jpg', '.jpeg', '.png'}
STATE = Path.home() / '.local/share/lens-tm-backup'


def key(path):
    return PREFIX + unicodedata.normalize('NFC', str(path))


def candidate(p, row, hints):
    info = hints.get(row['key'], {})
    entry = dict(key=row['key'], version=row['version'],
                 token=hashlib.sha256((row['key'] + ':' + row['version']).encode()).hexdigest(),
                 topic=info.get('topic', p.parent.name), title=info.get('title', p.stem),
                 dateISO=info.get('day', ''), id=info.get('article', '').split('.')[-1],
                 status=info.get('status', '검토 대기'), source=info.get('source', ''))
    evidence = p.parent / '기사근거.txt'
    if not info and evidence.is_file() and not evidence.is_symlink():
        text = evidence.read_text(errors='replace')[:2000]
        match = re.search(r'서울경제 (\d{4}-\d\d-\d\d)\s*\n([^\n]+)\n.*newsId=02100311\.(\d{17})', text)
        if match:
            entry.update(dateISO=match[1], source=match[2], id=match[3], title=match[2],
                         topic=p.parent.parent.name)
    return entry


def sync(root):
    assert root.name == 'openai cardnews' and root.is_dir()
    s3 = boto3.client('s3', region_name='us-east-1')
    args = dict(Bucket=os.environ['TIMEMACHINE_ASSETS_BUCKET'], ExpectedBucketOwner=os.environ['AWS_ACCOUNT_ID'])
    if not all(s3.get_public_access_block(**args)['PublicAccessBlockConfiguration'].values()) or s3.get_bucket_versioning(**args)['Status'] != 'Enabled':
        raise RuntimeError('Private versioned storage required')
    cache = STATE / 'sync.json'
    initial = STATE / '2026-12-28-inventory.json'
    state = json.loads(cache.read_text()) if cache.exists() else dict(rows={i['key']: i for i in json.loads(initial.read_text())})
    rows = state['rows']
    hints = STATE / 'hints.json'
    if not hints.exists() and (Path.home() / '.cache/lens-memory-cards/files.json').exists():
        base = Path.home() / '.cache/lens-memory-cards'
        files = json.loads((base / 'files.json').read_text())
        hints.write_text(json.dumps({key(Path(files[i['key']]).relative_to(root)): i
            for i in json.loads((base / 'catalog.json').read_text())}, ensure_ascii=False))
    metadata = json.loads(hints.read_text()) if hints.exists() else {}
    changed = 0
    failures = []
    for p in root.rglob('*'):
        if p.is_symlink() or not p.is_file() or any(x.startswith('.') for x in p.relative_to(root).parts):
            continue
        k = key(p.relative_to(root))
        stat = p.stat()
        stamp = [stat.st_mtime_ns, stat.st_size]
        old = rows.get(k, {})
        if stamp == old.get('stamp') or stat.st_mtime > time.time() - 60:
            continue
        if p.suffix.lower() not in IMAGES | {'.json', '.txt', '.md', '.csv', '.html'} and not old:
            continue
        try:
            data = p.read_bytes()
            if not data or stamp != [p.stat().st_mtime_ns, p.stat().st_size]:
                continue
            digest = base64.b64encode(hashlib.sha256(data).digest()).decode()
            if digest != old.get('sha256base64'):
                if p.suffix.lower() in IMAGES:
                    from PIL import Image
                    import io
                    with Image.open(io.BytesIO(data)) as im:
                        im.load()
                try:
                    head = s3.head_object(**args, Key=k, ChecksumMode='ENABLED')
                except ClientError as e:
                    if e.response['ResponseMetadata']['HTTPStatusCode'] != 404:
                        raise
                    head = {}
                if head.get('ChecksumSHA256') != digest:
                    if head.get('VersionId') != old.get('version'):
                        raise RuntimeError('Concurrent change: ' + k)
                    s3.put_object(**args, Key=k, Body=data, ChecksumSHA256=digest,
                                  ContentType=mimetypes.guess_type(p.name)[0] or 'application/octet-stream',
                                  **({} if old else {'IfNoneMatch': '*'}))
                    head = s3.head_object(**args, Key=k, ChecksumMode='ENABLED')
                checksum = head.get('ChecksumSHA256')
                if not checksum:
                    stored = s3.get_object(**args, Key=k, VersionId=head['VersionId'])['Body'].read()
                    checksum = base64.b64encode(hashlib.sha256(stored).digest()).decode()
                if checksum != digest or head['VersionId'] == 'null':
                    raise RuntimeError('S3 verification failed')
                rows[k] = dict(key=k, size=len(data), version=head['VersionId'], sha256base64=digest)
                changed += 1
            rows[k]['stamp'] = stamp
        except Exception as exc:
            failures.append((k, type(exc).__name__))
    if failures:
        print('Retry on next scan:', failures[:10], file=sys.stderr)
    if changed or not state.get('indexed'):
        cards = [candidate(root / k[len(PREFIX):], row, metadata) for k, row in rows.items()
                 if Path(k).suffix.lower() in IMAGES]
        cards.sort(key=lambda c: rows[c['key']].get('stamp', [0])[0], reverse=True)
        data = json.dumps(cards, ensure_ascii=False).encode()
        s3.put_object(**args, Key=QUEUE, Body=data, ContentType='application/json',
                      ChecksumSHA256=base64.b64encode(hashlib.sha256(data).digest()).decode())
        state['indexed'] = len(cards)
    temp = cache.with_suffix('.tmp')
    temp.write_text(json.dumps(state, ensure_ascii=False))
    temp.replace(cache)
    if failures:
        raise RuntimeError(f'{len(failures)} pending files')
    print(time.strftime('%F %T'), 'uploaded', changed, 'review', state['indexed'], flush=True)


if __name__ == '__main__':
    sync(Path(sys.argv[1]).resolve())

import copy
import importlib.util
import json
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('publication_corrections', ROOT / 'scripts/apply_publication_corrections.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
PLAN = json.loads((ROOT / 'seed/2026-10-15-audit-corrections.json').read_text())['articles']


def sample(item):
    publication = {'slug': item['slug'], 'title': '그대로', 'subtitle': '그대로',
                   'admin_extra': {'body_inline': {'category': '그대로', 'lenses': []}}, 'status': 'published'}
    lenses = publication['admin_extra']['body_inline']['lenses']
    for change in item['changes']:
        path = change['path']
        if len(path) == 1:
            publication[module.TOP_FIELDS[path[0]]] = copy.deepcopy(change['before'])
        else:
            lens = next((l for l in lenses if l['label'] == path[1]), None)
            if lens is None:
                lens = {'label': path[1], 'media_url': 'https://example.com/keep.mp3'}
                lenses.append(lens)
            lens[path[2]] = copy.deepcopy(change['before'])
    return publication


@pytest.mark.parametrize('item', PLAN, ids=lambda item: item['source_url'].rsplit('/', 1)[-1])
def test_reviewed_revision_preserves_unrelated_fields_and_input(item):
    before = sample(item)
    original = copy.deepcopy(before)
    after = module.revise(before, item['changes'])
    assert before == original
    assert after['slug'] == before['slug']
    assert after['status'] == 'published'
    assert after['admin_extra']['body_inline']['category'] == '그대로'
    assert all(l['media_url'] == 'https://example.com/keep.mp3' for l in after['admin_extra']['body_inline']['lenses'])
    for change in item['changes']:
        path = change['path']
        value = after[module.TOP_FIELDS[path[0]]] if len(path) == 1 else next(l for l in after['admin_extra']['body_inline']['lenses'] if l['label'] == path[1])[path[2]]
        assert value == change['after']


def test_concurrent_editor_change_stops_the_revision():
    item = PLAN[0]
    before = sample(item)
    before['admin_extra']['body_inline']['lenses'][0]['paragraphs'][0] = '편집자가 수정한 내용'
    with pytest.raises(ValueError, match='기존 값 변경 감지'):
        module.revise(before, item['changes'])


def test_media_replacement_is_rejected():
    item = copy.deepcopy(PLAN[3])
    before = sample(item)
    next(c for c in item['changes'] if c['path'][-1] == 'images')['after'][0]['url'] = 'https://example.com/replaced.jpg'
    with pytest.raises(ValueError, match='이미지 URL'):
        module.revise(before, item['changes'])


def test_unknown_field_is_rejected():
    with pytest.raises(ValueError, match='허용되지 않은'):
        module.revise(sample(PLAN[0]), [{'path': ['status'], 'before': 'published', 'after': 'draft'}])


def test_approved_quote_keeps_its_anchor_and_unchanged_intro():
    import hashlib
    before = ['표의 근거', '“유감”이라며 검토한다고 밝혔다.']
    after = [before[0], '“유감”이라고 밝혔다. 검토할 수 있다.']
    def digest(p):
        return hashlib.sha256(json.dumps(p, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()
    change = dict(path=['lenses', '레터', 'paragraphs'], before=before, after=after, preserve_letter_layout=True)
    doc = sample({'slug': 'example', 'changes': [change]})
    letter = doc['admin_extra']['body_inline']['lenses'][0]
    letter.update(panels=[dict(anchor=before[0])], panel_digest=digest(before),
                  visuals=[dict(kind='quote', anchor=before[1], items=['유감'])])
    revised = module.revise(doc, [change])['admin_extra']['body_inline']['lenses'][0]
    assert revised['panel_digest'] == digest(after)
    assert revised['visuals'][0]['anchor'] == after[1]
    assert letter['visuals'][0]['anchor'] == before[1]
    for invalid in [[after[0], '검토할 수 있다.'], ['바뀐 표', after[1]]]:
        with pytest.raises(ValueError):
            module.revise(doc, [dict(change, after=invalid)])

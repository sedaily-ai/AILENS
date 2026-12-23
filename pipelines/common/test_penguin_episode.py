import pytest

from penguin_episode import SPEAKERS, episode_images, prepare

NOW = '회사는 현재 생산라인 1개를 운영 중이다.'
PLAN = '향후 생산라인을 2개까지 늘리는 방안을 검토 중이다.'
ARTICLE = NOW + ' ' + PLAN


def draft():
    lines = ['라인이 몇 개예요?', '하나를 운영 중이야.', '옆에 모형을 놓아 볼게.', '벌써 증설했어요?',
             '추가 설치는 검토 중이야.', '도면과 실제 설비를 구분해야 해.', '계획은 바뀔 수 있군요.', '모형은 도면에 돌려놓을게요.']
    return dict(generation_status='ready', page_title='생산라인은 몇 개일까?', subtitle=ARTICLE, prop='a factory',
                selected_facts=[dict(fact_id='now', source_excerpt=NOW), dict(fact_id='plan', source_excerpt=PLAN)],
                quiz=dict(question='증설은 어느 단계일까?', choices=['검토', '완료'], correct=0,
                          answer='검토 중이다.', fact_ids=['plan']),
                cuts=[dict(cut=i, line=line, speaker=who, sfx='', image_prompt=f'scene {i}',
                           fact_ids=['now' if i <= 3 else 'plan'])
                      for i, (who, line) in enumerate(zip(SPEAKERS, lines), 1)])


def test_public_fields_only_and_resume():
    script = draft()
    prompts = prepare(script, ARTICLE)
    assert prepare(script, ARTICLE) == prompts
    assert len(set(prompts)) == 8 and all('penguin' in prompt and 'a factory' in prompt for prompt in prompts)
    images = episode_images(script, [str(i) for i in range(8)])
    assert all(i['text_caption'] and i['caption'].startswith(who+'　') for i, who in zip(images, SPEAKERS))
    assert set(images[0]['penguin']['quiz']) == {'question', 'choices', 'correct', 'answer'}
    assert all(set(i) == {'caption', 'text_caption', 'url'} for i in images[1:])
    with pytest.raises(ValueError):
        episode_images(script, ['x']*8)


@pytest.mark.parametrize('field,value', [('correct', True), ('choices', ['같음', '같음']), ('answer', '12억 원'),
                                        ('answer', '운영 중인 생산라인은 1개다.'), ('fact_ids', [])])
def test_bad_quiz(field, value):
    script = draft()
    script['quiz'][field] = value
    with pytest.raises(ValueError):
        prepare(script, ARTICLE)


@pytest.mark.parametrize('field,value', [('line', '이미 9개인가요?'), ('speaker', '기자'), ('line', ' '),
                                        ('sfx', '여섯글자이상'), ('fact_ids', ['bogus'])])
def test_bad_panel(field, value):
    script = draft()
    script['cuts'][0][field] = value
    with pytest.raises(ValueError):
        prepare(script, ARTICLE)


def test_factsheet_does_not_count_as_original():
    with pytest.raises(ValueError):
        prepare(draft(), NOW + '\n\n---\n[공용 팩트시트]\n' + PLAN)


@pytest.mark.parametrize("line", ["증설했나요", "증설했나요.", "증설했나요？", "증설했나요?!"])
def test_question_punctuation(line):
    script = draft()
    script['cuts'][3]['line'] = line
    prepare(script, ARTICLE)
    assert script['cuts'][3]['narration'] == '증설했나요?'


def test_declarative_line_cannot_be_promoted_to_question():
    script = draft()
    script['cuts'][3]['line'] = '증설할 거예요.'
    with pytest.raises(ValueError, match='4컷'):
        prepare(script, ARTICLE)


@pytest.mark.parametrize('review', [
    {'verdict': 'pass', 'quiz': {}},
    {'verdict': 'reject', 'reason': '불명확한 정답'},
    {'verdict': 'edit', 'lines': [{'cut': True, 'line': '안녕?'}]},
    {'verdict': 'edit', 'lines': [{'cut': 4, 'line': '안녕?', 'speaker': '분석가'}]},
    {'verdict': 'edit', 'lines': [{'cut': 4, 'line': '안녕?'}] * 2},
    {'verdict': 'edit', 'correct': 1},
])
def test_reviewer_cannot_change_quiz_or_structure(review):
    from penguin_episode import apply_review
    with pytest.raises(ValueError):
        apply_review(draft(), review)


@pytest.mark.parametrize('key,bad', [('question', '가'*49), ('choices', ['가'*33, '나'])])
def test_video_limits_before_render(key, bad):
    script = draft()
    script['quiz'][key] = bad
    with pytest.raises(ValueError):
        prepare(script, ARTICLE)


def test_headline_alone_is_not_body_evidence():
    script = draft()
    script['selected_facts'][0]['source_excerpt'] = '다른 생산라인을 지금 점검한다.'
    with pytest.raises(ValueError):
        prepare(script, '[원문 부제] 다른 생산라인을 지금 점검한다.\n\n'+ARTICLE)

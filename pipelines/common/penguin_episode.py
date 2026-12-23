"""발행용 펭귄 대화 각본. 원문 근거를 검사한 뒤에만 그림을 요청한다."""
import re

from claim_guard import original_article, unsupported_numeric_claims, unsupported_party_terms
from content_style import common_problems
from webtoon_contract import validate_storyboard

GUIDE = """서울경제 '펭귄의 경제 실험실' 8컷 뉴스 만화를 쓴다. 아래 기사만 자료로 사용한다.
독자가 헷갈릴 한 가지 차이를 고른다. 흥미를 위해 사실을 과장하지 않는다. 발언은 화자, 조사값은
대상·기간·단위, 전망이나 초안·검토안은 그 단계를 분명히 한다. 원문 밖 수치나 사건을 만들지 않는다.
책상 위에 손으로 만질 수 있는 모형 하나를 정한다. 같은 모형을 옮기거나 나누거나 겹쳐서 차이를 보여 준다.
펭귄은 호기심 많은 독자로 존댓말을 쓴다. 분석가는 친절하게 짧은 반말로 답한다.
1컷은 펭귄의 구체적인 질문, 2~3컷은 분석가의 실험과 관찰, 4컷은 펭귄이 오해하기 쉬운 질문.
4컷 뒤에는 아직 답이 공개되지 않은 두 선택지 퀴즈가 나온다. 같은 관점에서 답이 하나로 결정돼야 한다.
5~6컷에서 분석가가 정답과 근거를 설명한다. 7~8컷에서 펭귄이 자기 말로 정리하고 첫 장면의 물건을 다시 쓴다.
오답은 사실과 구별되는 해석으로 쓰며 가짜 수치를 넣지 않는다. 질문·선택지·답에 선택지 번호를 붙이지 않는다.
대사마다 자연스럽게 끝나는 한국어 한 문장, 42자 이내. 문장 조각, 화자명, 중복 대사 금지.
장면은 매 컷 다른 구도와 손짓·표정, 모형 상태를 영어로 쓴다. 펭귄과 분석가 이외의 인물, 글자나 로고는 그리지 않는다.
자막과 효과음은 그림 밖에서 붙인다. 효과음은 필요한 곳만 최대 5자. 아래 구조 그대로 JSON 하나를 출력한다.
{"generation_status":"ready","page_title":"핵심 질문","subtitle":"주체와 조건을 담은 설명 한 문장",
 "prop":"영어로 쓴 공통 모형 외형", "selected_facts":[{"fact_id":"a","source_excerpt":"본문에서 10자 이상 연속으로 그대로 발췌"}],
 "quiz":{"question":"독자가 풀 질문","choices":["선택지","다른 선택지"],"correct":0,"answer":"정답 근거 한 문장","fact_ids":["a"]},
 "cuts":[{"cut":1,"speaker":"펭귄","line":"대사","sfx":"","image_prompt":"English action and camera","fact_ids":["a"]}]}
cuts는 정확히 8개. 화자 순서는 펭귄, 분석가, 분석가, 펭귄, 분석가, 분석가, 펭귄, 펭귄.
correct는 첫 선택지면 0, 두 번째면 1. 근거는 두 가지 이상. 각 컷과 퀴즈의 fact_ids는 해당 내용과 수치를 뒷받침하는
근거 ID를 빠짐없이 연결한다. 기사에 근거가 부족하면 generation_status를 needs_article로 하고 cuts는 비운다."""

ART = """A single full-bleed horizontal 3:2 panel for a premium Korean slice-of-life webtoon.
Hand-drawn fine dark linework, rich luminous cel shading, expressive manhwa faces, subtle reflected light.
Same cozy high-rise Seoul study at blue hour, warm brass lamp on a polished walnut desk, through the window
tiny amber city lights and Namsan tower in a cobalt dusk sky. Exactly two original characters.
Analyst at left is a lean adult Korean man with tousled wavy black hair, thin round wire glasses,
black knit turtleneck, gentle amused eyes. His little desk companion at right is a tiny round chibi
black-and-white penguin, white heart-shaped face, big glossy black eyes, coral blush cheeks, orange beak
and feet, black flippers, royal blue knit beanie with a white pompom and two thin white stripes,
blue and white horizontal striped T-shirt, small golden yellow bow tie. Keep both outfits unchanged.
The penguin is the height of the seated man's head and stands on the desktop. Clear visual storytelling
through their gestures and the tabletop model. No split screens, no borders, no written marks."""

SPEAKERS = ('펭귄', '분석가', '분석가', '펭귄', '분석가', '분석가', '펭귄', '펭귄')


def _text(value, limit):
    if not isinstance(value, str) or not 0 < len(value.strip()) <= limit or re.search(r'[<>\r\n　]', value):
        raise ValueError(f'한 줄 1~{limit}자 문구가 필요합니다.')
    return value.strip()


def _check(text, source):
    bad = unsupported_numeric_claims(text, source) + unsupported_party_terms(text, source)
    if bad:
        raise ValueError('연결된 근거에서 확인할 수 없는 수치·정당 표현: ' + ', '.join(bad))


def prepare(script, article):
    """모든 공개 필드를 검사한다. 신규 생성과 재개에 동일하게 적용한다."""
    if not isinstance(script, dict) or script.get('generation_status') != 'ready':
        raise ValueError('원문 근거를 확보한 ready 각본이 필요합니다.')
    source = original_article(article)
    validate_storyboard(script, source)
    facts = {}
    for fact in script['selected_facts']:
        excerpt = fact.get('source_excerpt')
        if not isinstance(excerpt, str) or len(excerpt.strip()) < 10 or excerpt not in source:
            raise ValueError('근거를 원문에서 고치지 말고 10자 이상 연속 발췌하세요.')
        facts[fact['fact_id']] = excerpt
    if len(set(facts.values())) < 2:
        raise ValueError('서로 다른 원문 근거가 두 가지 이상 필요합니다.')

    def evidence(obj):
        ids = obj.get('fact_ids')
        if not isinstance(ids, list) or not ids or any(not isinstance(k, str) or k not in facts for k in ids):
            raise ValueError('퀴즈와 각 컷에 근거 ID를 연결하세요.')
        return '\n'.join(facts[k] for k in ids)

    title = _text(script.get('page_title'), 60)
    subtitle = _text(script.get('subtitle'), 140)
    prop = _text(script.get('prop'), 500)
    quiz = script.get('quiz')
    if not isinstance(quiz, dict) or type(quiz.get('correct')) is not int or quiz['correct'] not in (0, 1):
        raise ValueError('퀴즈 정답 위치는 0 또는 1입니다.')
    choices = quiz.get('choices')
    if not isinstance(choices, list) or len(choices) != 2 or len({_text(c, 55) for c in choices}) != 2:
        raise ValueError('퀴즈 선택지는 서로 다른 두 문구가 필요합니다.')
    question = _text(quiz.get('question'), 85)
    answer = _text(quiz.get('answer'), 160)
    quiz_text = '\n'.join([question, *choices, answer])
    _check(quiz_text, evidence(quiz))
    effects, lines, scenes = [], [], []
    for cut, speaker in zip(script['cuts'], SPEAKERS):
        if cut.get('speaker') != speaker:
            raise ValueError(f"{cut['cut']}컷은 {speaker} 대사입니다.")
        line = _text(cut.get('line'), 42)
        if not re.search('[가-힣]', line) or line in lines:
            raise ValueError('각 컷에 서로 다른 한국어 대사가 필요합니다.')
        _check(line, evidence(cut))
        scene = _text(cut['image_prompt'], 1200)
        if scene in scenes or not re.search('[A-Za-z]', scene) or re.search('[가-힣]', scene + prop):
            raise ValueError('공통 소품과 각기 다른 장면을 영어로 작성하세요.')
        scenes.append(scene)
        effect = cut.get('sfx', '')
        effects.append(_text(effect, 5) if effect else '')
        lines.append(line)
        cut['narration'] = line
    if not all(lines[i].endswith('?') for i in (0, 3)):
        raise ValueError('1컷과 4컷은 펭귄의 질문으로 끝내세요.')
    visible = '\n'.join([title, subtitle, quiz_text, *lines, *effects])
    _check(visible, source)
    problems = common_problems(visible, source)
    if problems:
        raise ValueError(' / '.join(problems))
    script['core_question'] = title
    script['penguin'] = dict(title=title, subtitle=subtitle, effects=effects,
                             quiz=dict(question=question, choices=choices, correct=quiz['correct'], answer=answer))
    return [f'{ART}\nRecurring prop: {prop}\nAction: {scene}' for scene in scenes]


def episode_images(script, urls):
    """기사 원문·각본·생성 지시는 CMS로 전송하지 않는다."""
    if len(urls) != 8 or len(set(urls)) != 8 or not all(urls):
        raise ValueError('펭귄 웹툰은 서로 다른 8컷이 모두 있어야 합니다.')
    images = [dict(url=url, caption=cut['speaker'] + '　' + cut['narration'], text_caption=True)
              for url, cut in zip(urls, script['cuts'], strict=True)]
    images[0]['penguin'] = script['penguin']
    return images

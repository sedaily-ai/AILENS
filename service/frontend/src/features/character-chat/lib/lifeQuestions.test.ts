import { expect, it } from 'vitest';
import { isLifeId, LIFE_EXAMPLES, lifeOpeningReply, recommendLifeEditor } from './lifeQuestions';
import { threadRows } from './threads';
import { characterCount, questionContext } from './questionRequest';

it('예시별로 문맥에 맞는 에디터를 고르고 모호하면 길잡이를 선택한다', () => {
  expect(LIFE_EXAMPLES.map(recommendLifeEditor)).toEqual(['soyul', 'soyul', 'junseo']);
  expect(recommendLifeEditor('주민 반응이 궁금해요')).toBe('haeun');
  expect(recommendLifeEditor('뭐부터 보면 돼요?')).toBe('penguin');
});

it('개념은 바로 답하고 지정하지 않은 버스와 지원사업은 한 번만 확인한다', () => {
  expect(lifeOpeningReply(LIFE_EXAMPLES[0], [])?.text).toContain('1만 1220원');
  const reply = lifeOpeningReply(LIFE_EXAMPLES[1], []);
  expect(reply?.text).toContain('어느 지역의 몇 번 버스인가요?');
  expect(lifeOpeningReply('해온시 23번 버스가 바뀌었나요?', [])).toBeUndefined();
  expect(lifeOpeningReply('해온시 23번이에요.', reply ? [reply] : [])).toBeUndefined();
  expect(lifeOpeningReply(LIFE_EXAMPLES[2], [])?.text).toContain('어느 시·군·구');
});

it('예시를 바꿔 말해도 개념 설명과 확인 질문을 바로 보여 준다', () => {
  expect(lifeOpeningReply('물가 상승률은 내렸다는데 장바구니는 왜 비싸죠?', [])?.text).toContain('오르는 속도');
  expect(lifeOpeningReply('병원 가는 버스 노선이 달라진대요. 뭘 보면 돼요?', [])?.text).toContain('몇 번 버스');
  expect(lifeOpeningReply('청년 이사비 지원을 받을 수 있나요?', [])?.text).toContain('어느 시·군·구');
  expect(recommendLifeEditor('청년 이사비 지원을 받을 수 있나요?')).toBe('junseo');
  expect(lifeOpeningReply('해온시 청년 이사비 지원을 받을 수 있나요?', [])).toBeUndefined();
  expect(lifeOpeningReply('물가 상승률이 2%로 내렸는데 다음 달 장바구니가 왜 더 비싸지나요?', [])).toBeUndefined();
});

it('생활 질문 식별자는 일반 기사와 구분되고 기사 없이 기록을 이어갈 수 있다', () => {
  const id = 'life-f7d6f102-b7ee-49b1-9b2c-4b31fbc69aab';
  expect(isLifeId(id)).toBe(true);
  expect(isLifeId('life-today-article')).toBe(false);
  const draft = { storyId: id, editor: 'junseo', at: 1, text: '질문 초안' };
  const rows = threadRows({}, {}, { [`${id}::junseo`]: draft }, () => undefined, '');
  expect(rows[0]).toMatchObject({ status: '작성 중', storyId: id });
});

it('생활 질문에는 기사 제목을 끼워 넣지 않고 서버 길이 제한을 지킨다', () => {
  const { limit, suffix } = questionContext('', '분석가', '숫자 중심', null, true);
  expect(suffix).not.toContain('사안:');
  expect(characterCount('가'.repeat(limit) + suffix)).toBe(300);
});

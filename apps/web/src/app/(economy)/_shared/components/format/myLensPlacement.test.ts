import { expect, it } from 'vitest';
import { myLensPlacement } from './myLensPlacement';

const article = { id: '2026-09-20-금리-올리고도-엔저-연휴-때-엔화-매수하나', source_url: 'https://www.sedaily.com/article/20093161' };
const blocks = Array.from({length:7}, (_,i) => ({ type: i ? 'p' : 'lead',
  text: i === 3 ? '19일 새벽 156엔대로의 하락이 그 사례입니다.' : '가'.repeat(22) }));
it('4번째 문단 다음에만 삽입', () => expect(myLensPlacement(article, blocks)?.index).toBe(4));
it('다른 레터나 출처에 삽입하지 않음', () => {
  expect(myLensPlacement({...article,id:'다른-레터'},blocks)).toBeNull();
  expect(myLensPlacement({...article,source_url:null},blocks)).toBeNull();
});
it('앵커 문구 소실이나 본문 비율 변경 시 생략', () => {
  expect(myLensPlacement(article,blocks.slice(1))).toBeNull();
  expect(myLensPlacement(article,blocks.slice(0,5))).toBeNull();
  expect(myLensPlacement(article,[...blocks,...blocks])).toBeNull();
});

it('생활물가 기사에만 장바구니 연결', () => {
  const fruit = {id:'2026-10-04-경제-9월-생활물가-과일은-내렸는데-채소는-줄줄이-올랐다',
    source_url:'https://www.sedaily.com/article/20097933'};
  const body = blocks.map((b,i) => i === 3 ? {...b, text:'세멸치와 죽방멸치로 나오면서 공급이 늘었어요.'} : b);
  expect(myLensPlacement(fruit,body)).toMatchObject({index:4, entry:{card:'basket-fruit'}});
  expect(myLensPlacement(article,body)).toBeNull();
  expect(myLensPlacement(fruit,blocks)).toBeNull();
  expect(myLensPlacement(fruit,body.map((b,i)=>i===1 ? body[3] : b))).toBeNull();
  expect(myLensPlacement(fruit,[...body,{type:'image'}])).toBeNull();
});

it('기존 기사도 편집자가 연결을 끄거나 다른 카드를 고르면 숨김', () => {
  for (const my_lens_card of ['none', 'basket-fruit', 'unknown']) {
    expect(myLensPlacement({...article,my_lens_card},blocks)).toBeNull();
  }
  expect(myLensPlacement({...article,my_lens_card:'fx-jpy'},blocks)?.index).toBe(4);
});
it('신규 기사에는 선택한 카드의 공통 문구만 사용', () => {
  const draft = {id:'2026-12-27-예시',source_url:'https://www.sedaily.com/article/12345678'};
  expect(myLensPlacement(draft, blocks)).toBeNull();
  for (const my_lens_card of ['fx-jpy','basket-fruit']) {
    const chosen = {...draft,my_lens_card};
    const result = myLensPlacement(chosen,blocks);
    expect(result?.entry.card).toBe(my_lens_card);
    expect(result?.entry.context).toBeUndefined();
    expect(myLensPlacement(chosen,blocks.slice(0,2))?.index).toBe(2);
    expect(myLensPlacement({...chosen,source_url:article.source_url},blocks)).toBeNull();
    expect(myLensPlacement({...chosen,source_url:null},blocks)).toBeNull();
  }
});

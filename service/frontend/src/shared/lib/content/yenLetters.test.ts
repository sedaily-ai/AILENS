import { it, expect } from 'vitest';
import { originalYen, yenLetters } from './yenLetters';

const post = { id:'2026-12-26-엔화-예시',date:'2026-12-26',category:'국제',
  headline:'[예시] 엔화 환전',source_url:'https://www.sedaily.com/article/12345678',my_lens_card:'fx-jpy' };
const today='2026-12-27';
it('새로 선택한 엔화 기사만 공개하고 중복과 미래 날짜를 제외',()=>{
  const feed=yenLetters([post,post,{...post,id:'2026-12-28-예시',date:'2026-12-28'}],today);
  expect(feed.letters).toEqual([{article:'12345678',title:post.headline,path:'/international/2026/12/26/2026-12-26-엔화-예시'}]);
  for (const my_lens_card of ['none','basket-fruit',undefined])
    expect(yenLetters([{...post,my_lens_card}],today).letters).toHaveLength(0);
  for (const change of [{source_url:null},{id:post.id+'?x'},{source_url:'https://example.org/article/12345678'}])
    expect(yenLetters([{...post,...change}],today).letters).toHaveLength(0);
});
it('기존 엔화 레터도 명시적으로 연결을 해제하면 제외',()=>{
  const legacy={...post,id:originalYen.slug,date:'2026-09-20',source_url:'https://www.sedaily.com/article/20093161',my_lens_card:undefined};
  expect(yenLetters([legacy],today).letters).toHaveLength(1);
  expect(yenLetters([{...legacy,my_lens_card:'none'}],today).letters).toHaveLength(0);
});

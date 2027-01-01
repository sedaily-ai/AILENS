import { expect, it, vi } from 'vitest';
import { comparison, forgetVisit, impact, loadVisit, remember } from './visit';

const yen = {key:'yen',date:'2027-01-02',amount:821.87,unit:'원',label:'100엔',source:'ECOS'};
const previous = {...yen,date:'2027-01-01',amount:834.17,seen:Date.now()};
it('같은 외화 금액을 기준으로 지난 방문의 환전 비용과 비교한다',()=>{
  const diff = comparison(yen,previous);
  expect(diff?.change).toBe('12.3원 하락');
  expect(impact('travel',yen.amount,diff?.delta,100000)).toContain('12,300원 줄었어요');
  expect(impact('travel',yen.amount,diff?.delta,20000)).toContain('2,460원 줄었어요');
});
it('첫 조회, 종목·지역·단위 변경, 과거 자료는 비교하지 않는다',()=>{
  expect(comparison(yen,null)).toBeNull();
  for(const changes of [{key:'usd'},{date:'2027-01-03'},{unit:'%'}])
    expect(comparison(yen,{...previous,...changes})).toBeNull();
  expect(comparison(yen,{...previous,amount:yen.amount})?.change).toBe('변동 없음');
});
it('금리 차이는 퍼센트포인트로 계산한다',()=>{
  const diff = comparison({...yen,amount:4.96,unit:'%'},{...previous,amount:4.98,unit:'%'});
  expect(diff?.change).toBe('0.02%p 하락');
  expect(impact('house',4.96,diff?.delta,0)).toContain('20,000원 줄었어요');
});
it('현재 값만 저장하고 30일이 지난 기록과 해제한 관심사는 재사용하지 않는다',()=>{
  const store = new Map();
  vi.stubGlobal('localStorage',{getItem:(k:string)=>store.get(k),setItem:(k:string,v:string)=>store.set(k,v),removeItem:(k:string)=>store.delete(k)});
  try {
    remember('travel',yen);
    remember('travel',previous);
    expect(loadVisit('travel')?.amount).toBe(821.87);
    const key = 'lens.last-reading.v1.travel';
    store.set(key,JSON.stringify({...previous,seen:Date.now()-31*86400000}));
    expect(loadVisit('travel')).toBeNull();
    forgetVisit('travel');
    expect(store.has(key)).toBe(false);
  } finally { vi.unstubAllGlobals(); }
});

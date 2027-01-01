import { expect,it } from 'vitest';
import { byQuarter, earnings } from './earnings';

const sample={company:'기업 A',quarter:'2026Q3',rev:2000000000000,op:50000000000,rcept:'20261116001482'};
it('매출과 영업이익 원본으로 이익률을 계산하고 원문에 연결한다',()=>{
  const result=earnings('A',sample);
  expect(result).toMatchObject({revenue:'2조원',profit:'500억원',margin:'2.5%',period:'2026년 3분기'});
  expect(result.link).toContain('rcpNo=20261116001482');
});
it('미제공과 0, 적자를 구분한다',()=>{
  expect(earnings('A',{...sample,rev:null,rcept:'invalid'})).toMatchObject({margin:'자료 없음',revenue:'자료 없음',link:undefined});
  expect(earnings('A',{...sample,rev:0}).margin).toBe('자료 없음');
  expect(earnings('A',{...sample,op:0}).margin).toBe('0.0%');
  expect(earnings('A',{...sample,op:-sample.op}).margin).toBe('-2.5%');
});
it('같은 기업은 분기마다 한 번만 집계하고 기준 분기 미확인 자료는 제외한다',()=>{
  const item={earnings:earnings('A',sample)};
  const groups=byQuarter([item,item,{earnings:earnings('B',sample)},{earnings:earnings('A',{...sample,quarter:'2026Q2'})},{earnings:earnings('C',{...sample,quarter:''})}]);
  expect(groups.map(g=>g.companies.map(c=>c.code))).toEqual([['A','B'],['A']]);
});

import type { Conditions } from '@/widgets/LivingDashboard/TopicContext';

type Company = NonNullable<Conditions['companies']>[string];
const missing='자료 없음';
const finite=(n?:number|null):n is number=>typeof n==='number' && Number.isFinite(n);
export function growth(n?:number|null){
  return finite(n)?(n>0?'+':'')+n.toLocaleString('ko-KR')+'%':missing;
}

function money(n?:number|null){
  if(!finite(n)) return missing;
  if(Math.abs(n)<1e8) return n.toLocaleString('ko-KR')+'원';
  const units=Math.round(Math.abs(n)/1e8);
  const trillion=Math.floor(units/10000);
  return (Math.abs(n)%1e8?'약 ':'')+(n<0?'−':'')+
    [trillion && trillion+'조',units%10000 && (units%10000).toLocaleString('ko-KR')+'억'].filter(Boolean).join(' ')+'원';
}

export function earnings(code:string,s:Company){
  const period=/^(\d{4})Q([1-4])$/.exec(s.quarter);
  const margin=finite(s.op) && finite(s.rev) && s.rev>0 ? (s.op/s.rev*100).toFixed(1)+'%' : missing;
  return {
    code,company:s.company,period:period?period[1]+'년 '+period[2]+'분기':null,
    revenue:money(s.rev),profit:money(s.op),margin,
    revenueChange:growth(s.revenueChange),profitChange:growth(s.operatingProfitChange),
    derived:s.derived===true,
    link:s.rcept && /^\d{14}$/.test(s.rcept)?'https://dart.fss.or.kr/dsaf001/main.do?rcpNo='+s.rcept:undefined
  };
}

export type Earnings=ReturnType<typeof earnings>;

export function byQuarter(reports:{earnings?:Earnings}[]){
  const groups=new Map<string,Map<string,Earnings>>();
  for(const {earnings:item} of reports){
    if(!item?.period) continue;
    const group=groups.get(item.period)??new Map<string,Earnings>();
    group.set(item.code,item);
    groups.set(item.period,group);
  }
  return Array.from(groups,([period,group])=>({period,companies:Array.from(group.values())}));
}

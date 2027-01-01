import type { Conditions } from '@/widgets/LivingDashboard/TopicContext';
import type { Topic } from './reports';

export const collectionKey='lens.report-conditions.v1';
export type Extra={topic:'house'|'stocks'|'exchange'; choice:Partial<Conditions>};
export function supportsExtras(topic:Topic):topic is Extra['topic'] {
  return topic==='house'||topic==='stocks'||topic==='exchange';
}

// Only retain user inputs. Prices, dates and regional observations come from each new edition.
export function extraFor(topic:Topic,c:Partial<Conditions>):Extra|undefined {
  const {currency='USD',yenAmount,dollars,exchangeFeeRate,stockCode,stockMetric,mode,housingDistrict,principal,currentRate,loanType}=c;
  if(topic==='exchange' && exchangeFeeRate!=null && Number.isFinite(exchangeFeeRate) && exchangeFeeRate>=0 && exchangeFeeRate<=20) {
    if(currency==='JPY' && yenAmount && Number.isInteger(yenAmount) && yenAmount>0 && yenAmount<=1e9)
      return {topic,choice:{currency,yenAmount,exchangeFeeRate}};
    if(currency==='USD' && dollars && Number.isFinite(dollars) && dollars>0 && dollars<=1e7)
      return {topic,choice:{currency,dollars,exchangeFeeRate}};
  }
  if(topic==='stocks' && stockCode && /^\d{6}$/.test(stockCode) && stockMetric && ['profit','revenue','disclosure'].includes(stockMetric))
    return {topic,choice:{stockCode,stockMetric}};
  if(topic==='house'){
    if((mode==='sale'||mode==='rent') && typeof housingDistrict==='string' && housingDistrict)
      return {topic,choice:{mode,housingDistrict}};
    if(mode==='loan' && principal && Number.isFinite(principal) && principal>0 && currentRate!=null && Number.isFinite(currentRate) && currentRate>=0 && currentRate<=30 && (loanType==='variable'||loanType==='fixed'))
      return {topic,choice:{mode,principal,currentRate,loanType}};
  }
}

export function readExtras():Extra[] {
  try {
    const stored=JSON.parse(localStorage.getItem(collectionKey)??'[]');
    if(Array.isArray(stored)) return stored.flatMap(x=>x?.choice ? extraFor(x.topic,x.choice)??[] : []);
  } catch { /* The primary reports remain usable without storage. */ }
  return [];
}

export function withChoice(c:Conditions,extra:Extra):Conditions {
  const next={...c,...extra.choice};
  if(extra.topic==='house') next.housing=c.areas?.[next.housingDistrict];
  return next;
}

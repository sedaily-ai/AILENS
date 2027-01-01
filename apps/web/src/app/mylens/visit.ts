import type { Reading } from '@/widgets/LivingDashboard/TopicContext';
import type { Topic } from './reports';

export type Snapshot = Pick<Reading,'key'|'amount'|'unit'|'date'>;
export type Visit = Snapshot & { seen:number };
const storageKey = (topic:Topic) => 'lens.last-reading.v1.'+topic;
const format = (n:number) => n.toLocaleString('ko-KR',{maximumFractionDigits:4});
const price = (n:number) => format(Math.round(n))+'원';

export function loadVisit(topic:Topic): Visit | null {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(topic)) || 'null');
    if (saved && typeof saved.key==='string' && typeof saved.unit==='string' && typeof saved.date==='string' &&
        Number.isFinite(saved.amount) && Number.isFinite(saved.seen) && saved.seen<=Date.now() && Date.now()-saved.seen<=30*86400000) return saved;
    if (saved) localStorage.removeItem(storageKey(topic));
  } catch { /* 저장소 접근이 제한된 환경 */ }
  return null;
}

export function forgetVisit(topic:Topic) {
  try {
    localStorage.removeItem(storageKey(topic));
    if (localStorage.getItem('lens.last-topic')===topic) localStorage.removeItem('lens.last-topic');
  } catch { /* 저장소 접근이 제한된 환경 */ }
}

export function remember(topic:Topic, {key,amount,unit,date}:Snapshot) {
  try {
    const latest = loadVisit(topic);
    if (latest?.key===key && latest.date>date) return true;
    localStorage.setItem(storageKey(topic),JSON.stringify({key,amount,unit,date,seen:Date.now()}));
    return true;
  } catch { return false; }
}

export function comparison(current:Snapshot, previous:Visit|null) {
  if (!previous || current.key!==previous.key || current.unit!==previous.unit || current.date<previous.date) return null;
  const delta = Number((current.amount-previous.amount).toFixed(4));
  const unit = current.unit==='%' ? '%p' : current.unit;
  const change = delta ? format(Math.abs(delta))+unit+(delta>0?' 상승':' 하락') : '변동 없음';
  return {delta,change,previous:format(previous.amount)+current.unit};
}

export function impact(topic:Topic,amount:number,delta:number|undefined,remainingYen:number) {
  const diff = (won:number)=>Math.round(Math.abs(won)) ? price(Math.abs(won))+(won>0?' 늘었어요.':' 줄었어요.') : '변하지 않았어요.';
  if (topic==='travel' || topic==='exchange') {
    const yen = topic==='travel';
    const quantity = yen ? remainingYen || 100000 : 1000;
    const count = quantity/(yen?100:1);
    const label = (yen && remainingYen ? '남은 ' : '예시 · ')+format(quantity)+(yen?'엔':'달러');
    return label+' 환전 비용은 '+price(amount*count)+'입니다(수수료 제외).'+
      (delta ? ' 지난번보다 '+diff(delta*count) : '');
  }
  if(topic==='house') return '원금 1억원을 유지하면 연 이자는 '+price(amount*1000000)+'입니다.'+
    (delta ? ' 지난번 금리로 계산한 금액보다 '+diff(delta*1000000) : ' 신규 대출 평균을 적용한 예시입니다.');
  if(topic==='town') return '휘발유 40L를 넣으면 평균 '+price(amount*40)+'입니다.'+(delta ? ' 지난번보다 '+diff(delta*40) : '');
  if(topic==='stocks') return '각 분기 영업이익을 전년 같은 분기와 비교한 증가율입니다.';
  return '서울 소매가격으로 계산한 품목 합계입니다. 실제 구입 비용과 차이가 있을 수 있어요.';
}

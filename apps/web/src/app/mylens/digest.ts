import type { Summary,Topic } from './reports';

export type Article={fact:string;link:string;basis:string;eventAt:string;dims?:{company?:string[];topic?:string[]}};
type Entry={topic:Topic;report:Summary};

export function noReading(value:string){
  return /확인 전|확인 중|미확인|조회 중|확인 불가|자료 없음|조회 불가|읽는 중/.test(value);
}

export function pendingReport(report:Summary){
  return !!report.unsupported || noReading(report.value);
}

export function digestLead(entries:Pick<Entry,'report'>[]){
  const changes=entries.flatMap(({report})=>report.highlight && !pendingReport(report)?[report.highlight]:[]);
  return changes.length ? changes.slice(0,2).join(' ') : '';
}

function matches({topic,report}:Entry,a:Article) {
  if(topic==='stocks') return !!report.earnings && a.dims?.company?.includes(report.earnings.code);
  if(topic==='exchange') return report.currency==='JPY'?/엔화|원[·/⁄]엔/.test(a.fact):/달러|원화/.test(a.fact);
  if(topic==='wallet') return a.dims?.topic?.includes('price') && /물가|장바구니|농산물/.test(a.fact);
  if(topic==='house') return report.query.includes('금리')?/주담대|주택담보대출/.test(a.fact):
    a.fact.includes(report.query.split(' ')[0]) && /전세|아파트|매매|집값/.test(a.fact);
  if(topic==='town') return a.fact.includes(report.title.split(' ')[0]);
  return false;
}

export function relatedNews(entries:Entry[],articles:Article[]=[]){
  const used=new Set<string>();
  const sorted=articles.filter(a=>typeof a?.fact==='string' && /^https:\/\/www\.sedaily\.com\/article\/\d+$/.test(a.link))
    .sort((a,b)=>Date.parse(b.eventAt)-Date.parse(a.eventAt));
  const result=[];
  for(const entry of entries){
    const article=sorted.find(a=>!used.has(a.link) && matches(entry,a));
    if(article){
      used.add(article.link);
      result.push({article,label:entry.report.title});
      if(result.length===3) break;
    }
  }
  return result;
}

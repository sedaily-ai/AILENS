import {cardKey, type MemoryCard, type series} from './memoryCardData';
import {keywords, similarCards, type CardMatch, type CardRow} from './similar';
import {closestTo} from './today';
import {isEconomy} from './economy';

// PC에서 5열 × 2행이 한 페이지다.
export const PAGE_SIZE = 10;
/** 화면에서 다른 이름으로 보여 주거나 더 큰 주제에 합치는 주제. 원래 이름으로도 검색된다. */
const SHOWN_AS:Record<string,string> = {'과자':'먹거리','라면':'먹거리','싸이월드':'디지털','삐삐와 휴대폰':'디지털','디지털 생활':'디지털','월드컵 응원':'경기와 응원','신문 지면':'경제','돈과 일':'경제'};
/** '전체' 바로 다음에 두는 주제. 다른 주제에 있던 경제 카드도 여기로 모은다. */
const FIRST = '경제';
const topicOf = (name:string) => SHOWN_AS[name] ?? name;
const norm = (text:string) => text.normalize('NFC').trim().toLowerCase();
type Entry = {card:MemoryCard; topic:string; search:string};
/** 카드마다 늘 같은 순번. 연도와 상관없이 섞되, 쪽을 넘기거나 새 카드가 올라와도 나머지 순서는 그대로다. */
const mixRank = (key:string) => {
  let h=2166136261;
  for (let i=0;i<key.length;i++) h=Math.imul(h^key.charCodeAt(i),16777619);
  h=Math.imul(h^(h>>>16),2246822507);
  h=Math.imul(h^(h>>>13),3266489909);
  return (h^(h>>>16))>>>0;
};
export function buildArchive(groups:typeof series) {
  const years:Record<string,number> = {};
  const sections = new Set<string>();
  const used = new Set<string>();
  const buckets = new Map<string,Entry[]>();
  let size=0, undated=0, previewCount=0;
  for (const group of groups) for (const card of group.cards) {
    const year=card.dateISO.slice(0,4);
    if (year) years[year]=(years[year]??0)+1;
    else undated++;
    if (card.section) sections.add(card.section);
    if (card.ref) previewCount++;
    size++;
    const own=topicOf(group.name);
    const topic=isEconomy({topic:own,subject:card.subject,title:card.title}) ? FIRST : own;
    used.add(topic);
    const search=norm([group.name,topic,group.title,card.title,card.subject,card.id,card.alt,card.dateISO,card.text].join(' '));
    if (!buckets.has(year)) buckets.set(year,[]);
    buckets.get(year)!.push({card,topic,search});
  }
  for (const rows of buckets.values()) rows.sort((a,b)=>
    a.card.dateISO.localeCompare(b.card.dateISO) || a.card.id.localeCompare(b.card.id));
  const facets={size,undated,previewCount,years,sections:[...sections],topics:[...new Set([FIRST,...groups.map(g=>topicOf(g.name))])].filter(t=>used.has(t)).sort((a,b)=>Number(b===FIRST)-Number(a===FIRST))};

  const mixed=[...buckets.values()].flat().map(row=>({row,key:cardKey(row.card)+row.card.id}))
    .map(entry=>({...entry,rank:mixRank(entry.key)}))
    .sort((a,b)=>a.rank-b.rank || a.key.localeCompare(b.key)).map(({row})=>row);
  // 비슷한 카드를 처음 찾을 때 한 번만 만든다.
  let index:{rows:CardRow[]; byKey:Map<string,CardRow>; frequency:Map<string,number>}|null=null;
  const indexed=()=>{
    if (index) return index;
    const rows:CardRow[]=[], byKey=new Map<string,CardRow>(), frequency=new Map<string,number>();
    for (const entries of buckets.values()) for (const {card,topic} of entries) {
      const row={card,topic,words:keywords(card)};
      byKey.set(cardKey(card),row);
      for (const word of row.words) frequency.set(word,(frequency.get(word)??0)+1);
      rows.push(row);
    }
    return index={rows,byKey,frequency};
  };
  /** 카드 한 장과 함께 볼 카드. key에 맞는 카드가 없으면 null. */
  const related=(key:string):{card:MemoryCard; topic:string; items:MemoryCard[]; match:CardMatch}|null=>{
    const {rows,byKey,frequency}=indexed();
    const target=byKey.get(key);
    if (!target) return null;
    return {card:target.card,topic:target.topic,...similarCards(target,rows,frequency)};
  };

  const search=(params:URLSearchParams)=>{
    const focus=params.get('focus')||'2002';
    const year=params.get('year')||'';
    const query=norm(params.get('q')||'');
    const topics=params.getAll('topic').filter(Boolean);
    const near=params.get('near')||'';
    const day=params.get('day')||'';
    const section=params.get('section')||'';
    const page=params.get('page')||'1';
    const mode=params.get('mode')||'browse';
    if (!/^[1-9]\d{0,6}$/.test(page) || !/^\d{4}$/.test(focus) || !/^(\d{4})?$/.test(near) || !/^(\d{4}-\d\d-\d\d)?$/.test(day) ||
        !/^(\d{4}|undated)?$/.test(year) || !['browse','featured'].includes(mode) ||
        query.length>200 || topics.length>50 || topics.some(t=>t.length>100) || section.length>100) throw new RangeError('query');
    const closest=(to:string)=>{
      const distance=(y:string)=>y ? Math.abs(Number(y)-Number(to)) : Infinity;
      return [...buckets.keys()].sort((a,b)=>distance(a)-distance(b)||a.localeCompare(b));
    };
    // 연도를 고르지 않으면 모든 해를 섞어 보여 준다.
    const lists=year ? [buckets.get(year==='undated'?'':year)??[]]
      : near ? closest(near).map(y=>buckets.get(y)!) : [mixed];
    const exact=buckets.has(focus);
    const candidates=exact ? buckets.get(focus)! : closest(focus).filter(Boolean).slice(0,3)
      .flatMap(y=>day ? buckets.get(y)! : buckets.get(y)!.slice(0,3)).slice(0,day ? undefined : 3);
    const seen=new Set<string>();
    const primary:MemoryCard[]=[], variants:MemoryCard[]=[];
    const ordered=day ? closestTo(candidates,day,r=>r.card.dateISO).slice(0,exact ? undefined : 3)
      : [...candidates].sort((a,b)=>Number(!a.card.text)-Number(!b.card.text));
    for (const {card} of ordered) {
      const key=card.id||card.dateISO;
      (seen.has(key)?variants:primary).push(card);
      seen.add(key);
    }
    const featured=primary.concat(variants);
    // 첫 화면에는 늘 두 장을 둔다. 그해 카드가 모자라면 가장 가까운 날짜의 카드로 채운다.
    if (day && featured.length<2) {
      const others=[...buckets.values()].flat().map(r=>r.card).filter(card=>!featured.includes(card) && !(card.id && seen.has(card.id)));
      featured.push(...closestTo(others,day,card=>card.dateISO).slice(0,2-featured.length));
    }
    const items:MemoryCard[]=[];
    let total=0;
    const offset=(Number(page)-1)*PAGE_SIZE;
    if (mode==='featured') {
      total=featured.length;
      items.push(...featured.slice(offset,offset+PAGE_SIZE));
    } else for (const bucket of lists) {
      if (!topics.length && !section && !query) {
        const start=Math.max(0,offset-total);
        if (start<bucket.length && items.length<PAGE_SIZE) {
          items.push(...bucket.slice(start,start+PAGE_SIZE-items.length).map(r=>r.card));
        }
        total+=bucket.length;
        continue;
      }
      for (const row of bucket) {
        if (topics.length && !topics.includes(row.topic)) continue;
        if (section && (section==='시안'?(row.card.variants??0)<=1:row.card.section!==section)) continue;
        if (query && !row.search.includes(query)) continue;
        if (total++>=offset && items.length<PAGE_SIZE) items.push(row.card);
      }
    }
    return {...facets,day,items,total,page:Number(page),exact,featured:featured.slice(0,2),featureCount:featured.length};
  };
  const inYear=(year:string)=>(buckets.get(year)??[]).map(row=>row.card);
  return Object.assign(search,{related,inYear});
}
export type ArchivePage = ReturnType<ReturnType<typeof buildArchive>>;

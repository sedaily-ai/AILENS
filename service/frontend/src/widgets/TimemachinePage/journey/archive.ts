import type {MemoryCard, series} from './memoryCardData';

export const PAGE_SIZE = 24;
const norm = (text:string) => text.normalize('NFC').trim().toLowerCase();
type Entry = {card:MemoryCard; topic:string; search:string};
export function buildArchive(groups:typeof series) {
  const years:Record<string,number> = {};
  const sections = new Set<string>();
  const buckets = new Map<string,Entry[]>();
  let size=0, undated=0, previewCount=0;
  for (const group of groups) for (const card of group.cards) {
    const year=card.dateISO.slice(0,4);
    if (year) years[year]=(years[year]??0)+1;
    else undated++;
    if (card.section) sections.add(card.section);
    if (card.ref) previewCount++;
    size++;
    const search=norm([group.name,group.title,card.title,card.subject,card.id,card.alt,card.dateISO,card.text].join(' '));
    if (!buckets.has(year)) buckets.set(year,[]);
    buckets.get(year)!.push({card,topic:group.name,search});
  }
  for (const rows of buckets.values()) rows.sort((a,b)=>
    a.card.dateISO.localeCompare(b.card.dateISO) || a.card.id.localeCompare(b.card.id));
  const facets={size,undated,previewCount,years,sections:[...sections],topics:groups.map(g=>g.name)};

  return (params:URLSearchParams)=>{
    const focus=params.get('focus')||'2002';
    const year=params.get('year')||'';
    const query=norm(params.get('q')||'');
    const topic=params.get('topic')||'';
    const section=params.get('section')||'';
    const page=params.get('page')||'1';
    const mode=params.get('mode')||'browse';
    if (!/^[1-9]\d{0,6}$/.test(page) || !/^\d{4}$/.test(focus) ||
        !/^(\d{4}|undated)?$/.test(year) || !['browse','featured'].includes(mode) ||
        query.length>200 || topic.length>100 || section.length>100) throw new RangeError('query');
    const distance=(y:string)=>y ? Math.abs(Number(y)-Number(focus)) : Infinity;
    const order=[...buckets.keys()].sort((a,b)=>distance(a)-distance(b)||a.localeCompare(b));
    const exact=buckets.has(focus);
    const candidates=exact ? buckets.get(focus)! : order.filter(Boolean).slice(0,3)
      .flatMap(y=>buckets.get(y)!.slice(0,3)).slice(0,3);
    const seen=new Set<string>();
    const primary:MemoryCard[]=[], variants:MemoryCard[]=[];
    for (const {card} of [...candidates].sort((a,b)=>Number(!a.card.text)-Number(!b.card.text))) {
      const key=card.id||card.dateISO;
      (seen.has(key)?variants:primary).push(card);
      seen.add(key);
    }
    const featured=primary.concat(variants);
    const items:MemoryCard[]=[];
    let total=0;
    const offset=(Number(page)-1)*PAGE_SIZE;
    if (mode==='featured') {
      total=featured.length;
      items.push(...featured.slice(offset,offset+PAGE_SIZE));
    } else for (const y of order) {
      if (year && (year==='undated'?'':year)!==y) continue;
      const bucket=buckets.get(y)!;
      if (!topic && !section && !query) {
        const start=Math.max(0,offset-total);
        if (start<bucket.length && items.length<PAGE_SIZE) {
          items.push(...bucket.slice(start,start+PAGE_SIZE-items.length).map(r=>r.card));
        }
        total+=bucket.length;
        continue;
      }
      for (const row of bucket) {
        if (topic && row.topic!==topic) continue;
        if (section && (section==='시안'?(row.card.variants??0)<=1:row.card.section!==section)) continue;
        if (query && !row.search.includes(query)) continue;
        if (total++>=offset && items.length<PAGE_SIZE) items.push(row.card);
      }
    }
    return {...facets,items,total,page:Number(page),exact,featured:featured.slice(0,2),featureCount:featured.length};
  };
}
export type ArchivePage = ReturnType<ReturnType<typeof buildArchive>>;

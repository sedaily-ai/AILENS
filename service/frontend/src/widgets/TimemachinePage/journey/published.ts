import { shelfFor } from './preview';
import { series } from './memoryCardData';

export const directory = '/timemachine-newspaper/cards/';
type Published = { topic: string; file: string; id: string; dateISO: string; title: string; text: string; alt: string };

export function withPublished(data: unknown): typeof series {
  if (!Array.isArray(data)) return series;
  const groups = series.map(g=>({...g, cards:[...g.cards]}));
  const articles = new Set(series.flatMap(group => group.cards.map(card => card.id)));
  const files = new Set<string>();
  for (const row of data as Published[]) {
    if (!row || ![row.topic,row.title,row.alt,row.text,row.id,row.file,row.dateISO].every(v=>typeof v==='string' && v.trim()) ||
        !/^[a-f0-9]{32}\.webp$/.test(row.file) || !/^\d{17}$/.test(row.id) || !/^\d{4}-\d\d-\d\d$/.test(row.dateISO)) continue;
    if (articles.has(row.id) || files.has(row.file)) continue;
    articles.add(row.id);
    files.add(row.file);
    let group = groups.find(g=>g.name===row.topic);
    if (!group) {
      group = {name:row.topic, title:row.title, topic:'', cards:[]};
      groups.push(group);
    }
    group.cards.push({id:row.id, title:row.title, dateISO:row.dateISO, image:directory+row.file, text:row.text, alt:row.alt});
  }
  return groups;
}

// Public AI illustrations are separate from editor-approved cards.
// Only copy display fields from the CDN manifest. Never accept arbitrary URLs.
export function withEditions(base:typeof series, data:unknown):typeof series {
  if (!Array.isArray(data)) return base;
  const ids = new Set(base.flatMap(g=>g.cards.map(c=>c.id)).filter(Boolean));
  const files = new Set<string>();
  const groups:typeof series = [];
  for (const row of data) {
    if (!row || typeof row.file!=='string' || !/^[a-f0-9]{40}\.webp$/.test(row.file) ||
        typeof row.id!=='string' || !/^(?:\d{17})?$/.test(row.id) ||
        typeof row.dateISO!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.dateISO) ||
        typeof row.title!=='string' || !row.title.trim() || typeof row.topic!=='string' ||
        files.has(row.file) || (row.id && ids.has(row.id))) continue;
    files.add(row.file);
    if (row.id) ids.add(row.id);
    const shelf=shelfFor(row.topic);
    const name=row.id ? shelf?.[1] ?? '일상과 문화' : '신문 지면';
    let group=groups.find(g=>g.name===name);
    if (!group) {
      group={name,title:row.id ? shelf?.[2] ?? name : name,topic:'',cards:[]};
      groups.push(group);
    }
    group.cards.push({id:row.id,title:row.title,dateISO:row.dateISO,subject:row.topic,
      image:directory+'editions/'+row.file,alt:row.title,text:'',status:'AI 재구성'});
  }
  return base.concat(groups);
}

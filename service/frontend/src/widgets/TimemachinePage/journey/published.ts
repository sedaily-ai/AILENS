import { series } from './memoryCardData';

export const directory = '/timemachine-newspaper/cards/';
type Published = { topic: string; file: string; id: string; dateISO: string; title: string; text: string; alt: string };

export function withPublished(data: unknown): typeof series {
  if (!Array.isArray(data)) return series;
  const groups = series.map(g=>({...g, cards:[...g.cards]}));
  for (const row of data as Published[]) {
    if (!row || ![row.topic,row.title,row.alt,row.text,row.id,row.file,row.dateISO].every(v=>typeof v==='string' && v.trim()) ||
        !/^[a-f0-9]{32}\.webp$/.test(row.file) || !/^\d{17}$/.test(row.id) || !/^\d{4}-\d\d-\d\d$/.test(row.dateISO)) continue;
    let group = groups.find(g=>g.name===row.topic);
    if (!group) {
      group = {name:row.topic, title:row.title, topic:'', cards:[]};
      groups.push(group);
    }
    group.cards.push({id:row.id, title:row.title, dateISO:row.dateISO, image:directory+row.file, text:row.text, alt:row.alt});
  }
  return groups;
}

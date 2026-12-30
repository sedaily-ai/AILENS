// /words와 동일한 CMS 조회 범위. 완결된 KST 7일을 휴간일 포함 집계한다.
const get = async (channel, limit) => {
  const response = await fetch(`https://ailens.sedaily.ai/api/v2/posts?channel=${channel}&limit=${limit}`);
  if (!response.ok) throw Error(String(response.status));
  const { posts } = await response.json();
  if (!posts.length) throw Error(channel);
  return posts;
};
const [lens, letters] = await Promise.all([get('lens', 1000), get('letters', 100)]);
const terms = new Set([...letters, ...lens.flatMap(p => p.lenses)]
  .flatMap(p => (p.keywords ?? []).map(k => k.term.trim())).filter(Boolean));
const day = n => new Date(Date.now() + 9*3600000 - n*86400000).toISOString().slice(0,10);
if (!lens.some(p => p.date < day(7))) throw Error('조회 범위 부족');
const days = Array.from({length:7}, (_,i) => day(7-i));
const counts = days.map(date => new Set(lens.filter(p => p.date === date).map(p => p.id)).size);
console.log({ measuredAt: new Date(), terms: terms.size, days, counts, average: counts.reduce((a,b)=>a+b,0)/days.length });

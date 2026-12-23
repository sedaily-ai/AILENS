import { dayListOf, type LensId } from './paperLenses';

export const narrators = {
  haeun: ['이야기꾼', '사람의 목소리', '그날 신문을 펼친 사람들은 누구의 이야기에 귀를 기울였을까요?'],
  mincheol: ['분석가', '숫자와 전망', '그때 사람들이 내다본 미래는 지금과 얼마나 닮았을까요?'],
  junseo: ['실용주의자', '생활과 제도', '당시의 변화가 우리 집 살림에는 어떤 의미였을까요?'],
  soyul: ['공감러', '일상의 풍경', '그날 하루를 시작하던 가족의 모습을 떠올리며 읽어 보세요.'],
} as const;

function commentary(id: LensId, text: string) {
  if (id === 'mincheol') {
    const numbers = [...new Set(text.match(/\d[\d,.]*\s?(?:%|조|억|만|천|원|달러|명|배|건)(?:원|달러|명)?/gu))];
    if (numbers.length > 1) return `‘${numbers[0]}’과 ‘${numbers[1]}’. 두 수치가 각각 누구에게, 어떤 기준으로 쓰였는지 짚어 볼까요?`;
    if (numbers.length) return `‘${numbers[0]}’에 눈길이 가요. 당시 이 수치가 왜 기사에 실렸을지 생각하며 읽어 보세요.`;
  }
  if (id === 'haeun' && /구조조정|부실기업/.test(text)) return '회사 사정이 어려워지면 그곳에서 일하는 사람들의 내일도 달라져요. 이 소식을 기다렸을 직원들의 마음은 어땠을까요?';
  if (id === 'haeun' && /월드컵|대표팀/.test(text)) return '경기장 밖에도 이야기가 있어요. 그날 가족과 이웃이 어디에 모여 경기를 봤을지 떠올려 보세요.';
  if (id === 'soyul') {
    if (text.includes('구조조정')) return '구조조정은 회사가 다시 힘을 내도록 사업이나 조직, 빚의 규모를 조정하는 일이에요.';
    if (text.includes('금리')) return '금리는 돈을 빌리거나 맡길 때 붙는 이자의 비율이에요. 그 시절 통장을 떠올리면 조금 더 가깝게 느껴져요.';
    if (text.includes('환율')) return '환율은 한 나라의 돈을 다른 나라 돈과 바꿀 때의 비율이에요. 여행 가기 전 환전할 때 만나는 숫자죠.';
  }
  const quoted = text.match(/[“"]([^”"]{5,34})[”"]/u)?.[1];
  if (id === 'haeun' && quoted) return `“${quoted}” 이 말에 담긴 당시의 분위기를 상상해 보세요.`;
  if (id === 'junseo' && /시행|도입|폐지|인상|개정/.test(text)) return '신문이 나온 날과 실제로 바뀌는 날은 다를 수 있어요. 언제부터 누구에게 적용되는지가 핵심이에요.';
  if (id === 'soyul' && /월세|물가|요금|월급|집값/.test(text)) return '가계부를 쓰던 가족에게는 이 소식이 어떻게 다가왔을까요?';
  return narrators[id][2];
}

export function birthStories(rows: { title: string; content: string }[], id: LensId) {
  const unique = new Map<string, string>();
  for (const row of rows) {
    const title = row.title.trim();
    if (!title || /^\[(광고|사진)\]/.test(title) || unique.has(title)) continue;
    unique.set(title, row.content.trim());
  }
  const items = Array.from(unique, ([headline, body]) => ({
    key: headline, headline, sentences: body.split(/\n+|(?<=[다요]\.["”]?)\s+/).map(line => line.trim()).filter(line => line !== headline),
  }));
  const picks = dayListOf(items, id, 3);
  const titles = Array.from(new Set([...picks.map(p => p.key), ...unique.keys()])).slice(0, 3);
  return titles.map(title => {
    const sentences = items.find(item => item.key === title)?.sentences ?? [];
    const line = picks.find(p => p.key === title)?.text
      ?? sentences.find(s => s.length >= 12 && s.length <= 120 && /[다요][.”"]*$/.test(s))
      ?? sentences.find(s => s.length >= 10) ?? '';
    const excerpt = line.length > 120 ? line.slice(0, 119) + '…' : line;
    return { title, excerpt, comment: commentary(id, title + ' ' + excerpt) };
  });
}

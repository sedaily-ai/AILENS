import type { series } from './memoryCardData';

const shelves: [RegExp,string,string][] = [
  [/야구|구장|골프|월드컵|김연아|박세리|박찬호|올림픽|라이온즈|스포츠|농구|테니스|랜더스|WBC|타이거즈|이글스|마라톤|고척돔/,'경기와 응원','관중석을 들썩이게 한 순간들'],
  [/음료|식품|초코파이|라면|우유|롯데리아|피자|커피|급식|외식|빵집|과자|다방|맥도날드|스타벅스|아이스크림|짜장면|배달앱|파리바게뜨|도시락|성심당|김밥/,'먹거리','그 시절, 한 끼의 기억'],
  [/게임기|공중전화|삐삐|단말기|통신|DVD|인터넷 개통|DMB|메신저|태블릿|전자책|알파고|스마트폰|폴더폰|디지털카메라|PC방|인공지능|챗GPT/,'디지털 생활','공중전화에서 인공지능까지'],
  [/여행|휴가|KTX|교통|버스|공항|제주도|해수욕장|소형차|전기차|자동차|국산차|인천항/,'교통과 여행','어디까지 가 보셨나요?'],
  [/유통|상가|문방구|백화점|마트|시장|쿠팡|다이소|올리브영|코스트코|선물/,'장보기','동네 가게에서 대형마트까지'],
  [/금융|증권|신용카드|은행|노동|월급|만원|위기|지폐|현금|물가|투자|유가|산업|벤처|테크노|아파트/,'돈과 일','월급봉투와 지갑 속 이야기'],
  [/신촌|청계천|강남|판자촌|전주|부산|명동|잠실|이태원|강릉|성수동|충장로|남산|치수/,'동네 풍경','우리가 걷던 거리'],
];

export function shelfFor(topic:string) {
  return shelves.find(([pattern])=>pattern.test(topic));
}

export function withPreview(base: typeof series, drafts: unknown): typeof series {
  if (!Array.isArray(drafts)) return base;
  const seen = new Set<string>();
  const original = base.map(g=>({...g,cards:g.cards.map(c=>({...c}))}));
  const files = new Map(original.flatMap(g=>g.cards.map(c=>[c.image ?? c.id,c] as const)));
  const groups: typeof series = [];
  for (const row of drafts) {
    if (!row || !/^[a-f0-9]{64}$/.test(row.ref) || seen.has(row.ref) ||
        !/^(?:[0-9]{17})?$/.test(row.id) || !/^(?:[0-9]{4}-[0-9]{2}-[0-9]{2})?$/.test(row.dateISO)) continue;
    seen.add(row.ref);
    const metadata = {ref:row.ref,status:row.status,section:row.section,subject:row.topic,variants:row.variants};
    const bundled = row.bundle && files.get(row.bundle);
    if (bundled) {
      Object.assign(bundled,metadata);
      continue;
    }
    const shelf = shelfFor(row.topic);
    const name = !row.dateISO ? '비교 자료' : !row.id ? '신문 지면' : shelf?.[1] ?? '일상과 문화';
    let group = groups.find(g=>g.name===name);
    if (!group) {
      group = {name, title:!row.id ? name : shelf?.[2] ?? '학교와 집, 우리들의 하루', topic:'',cards:[]};
      groups.push(group);
    }
    const {id,title,dateISO,text,alt,ref} = row;
    group.cards.push({...metadata,id,title,dateISO,text,alt,image:'/api/memory-preview?ref='+ref});
  }
  return original.concat(groups);
}

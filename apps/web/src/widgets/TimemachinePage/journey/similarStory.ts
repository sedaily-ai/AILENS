import { curations } from '@/features/news-feed/components/memory/data/curations';
import { episodes } from '@/features/news-feed/components/memory/data/episodes';
import { snackStories } from '@/features/news-feed/components/memory/data/snackStories';
import { chapterId } from '@/features/news-feed/components/memory/lib/chapterId';
import type { MemoryCard } from './memoryCardData';
import { dateGap, keywords } from './similar';

// 글 전체가 딸려 오므로 서버(api/memory-archive)에서만 부른다. 화면은 타입만 가져간다.

/** 카드 제목·주제어에서 찾는 말과 그 분야의 이야기. 좁은 소재를 먼저 둔다. */
const FIELDS: readonly [RegExp, readonly string[]][] = [
  [/KIA|기아 타이거즈|타이거즈/, ['team-kia']], [/라이온즈/, ['team-samsung']], [/베어스/, ['team-doosan']], [/트윈스/, ['team-lg']],
  [/자이언츠|사직구장|사직 ?야구/, ['team-lotte']], [/랜더스|와이번스|SSG ?구장/, ['team-ssg']], [/이글스|류현진/, ['team-hanwha']],
  [/야구|잠실구장|고척돔|WBC|박찬호|한국시리즈|홈런|이승엽|추신수/, ['cur-baseball', 'team-kia', 'team-samsung', 'team-doosan', 'team-lg', 'team-lotte', 'team-ssg', 'team-hanwha']],
  [/바둑|이세돌|알파고/, ['cur-baduk', 'cur-ai']], [/인공지능|(?<![A-Za-z])AI(?![A-Za-z])|챗GPT|챗봇/, ['cur-ai']],
  [/크리스마스|성탄|산타/, ['cur-christmas']], [/설날|(?:^|\s)설 |세뱃돈|설연휴/, ['cur-seollal']], [/추석|한가위/, ['cur-chuseok']], [/명절|귀성/, ['cur-seollal', 'cur-chuseok']],
  [/라면|농심|삼양/, ['cur-ramen']], [/과자|초코파이|새우깡|오리온|빙그레|스낵|제과|빼빼로/, ['cur-snack']],
  [/서점|교보문고|(?<![대정])책|도서|소설|출판/, ['cur-books']], [/(?<![민국])영화|극장|CGV|메가박스/, ['cur-movies']], [/드라마|시청률|오징어 ?게임/, ['cur-drama']],
  [/자동차|승용차|소형차|경차|티코|포니|현대차|기아차|국산차|전기차|수소차|차값|신차|내비게이션|휘발유|주유|주차|고속도로|운전/, ['cur-car']],
  [/부산|해운대|남포동|자갈치|광안리/, ['cur-busan']],
  [/서울(?:은|의|시|역|광장|고가|풍경| 지하철| 아파트)|청계천|강남|잠실|명동|종로|남산|여의도|성수동|이태원|신촌|홍대|압구정|세운상가|광화문|동대문|한강|판자촌/, ['cur-seoul']],
  // 여기부터는 소재보다 넓은 분야.
  [/고속버스|직행버스|기차|열차|KTX|철도|고속철/, ['cur-chuseok', 'cur-seollal', 'cur-car']],
  [/택시|교통/, ['cur-car']],
  [/아이스크림|배스킨라빈스|음료|우유|커피|다방|빵|피자|치킨|햄버거|롯데리아|맥도날드|스타벅스|바게뜨|김밥|도시락|급식|짜장면|외식|식품|배달 ?음식|배달앱|배달의민족|생수|성심당/, ['cur-snack', 'cur-ramen']],
  [/교육|수능|교과서|전자책|대학가|학원|참고서/, ['cur-books']],
  [/비디오|DVD|한류|텔레비전/, ['cur-movies', 'cur-drama']],
];

/** 같은 분야의 이야기가 없는 소재. 본문에서 그 소재를 실제로 다룬 글을 찾는다. */
const MENTIONS: readonly [RegExp, RegExp][] = [
  [/축구|월드컵|박지성|손흥민|맨유|토트넘/, /축구|월드컵/],
  [/올림픽|농구|배구|테니스|골프|마라톤|수영|쇼트트랙|김연아|박세리|스포츠|선수|경기장/, /선수|우승|경기|메달/],
  [/증시|증권|주가|주식|코스피|펀드|동학개미|객장|환율|외환|금융|은행|금리|예금|대출|카드대란|신용카드|현금|지폐|투자/, /증시|주가|한국은행|은행|금리|환율|달러/],
  [/아파트|부동산|주택|주거|집값|전세|월세|분양|상권|판교/, /아파트|부동산|집값|상인|복원/],
  [/월급|연봉|임금|취업|채용|신입|일자리|고용|파업|노조|공장|산업|수출|무역|제조/, /공장|공단|월급|임금|연봉|노동|수출/],
  [/백화점|마트|시장|편의점|쇼핑|상가|유통|매장|다이소|쿠팡|올리브영|무신사|문방구|혼수|선물/, /백화점|마트|시장|편의점|쇼핑|매장|가게|상인/],
  [/가격|요금|물가|값|가계부|등록금|용돈|소비|만원|백원/, /물가|가격|인상|인하/],
  [/버스|지하철|택시|교통|공항|비행기|항공|여행|휴가|관광|해수욕장|제주/, /기차|열차|지하철|여행|공항|관광/],
  [/교복|패션|옷|화장품|신발|미용/, /재킷|한복|운동복|유니폼|화장품|신발/],
  [/휴대폰|스마트폰|갤럭시|아이폰|애니콜|통신|메신저|카카오|카톡|문자|벨소리|삐삐|싸이월드|네이버|인터넷|PC|컴퓨터|노트북|태블릿|게임|MP3|아이팟|워크맨|카메라|디지털|반도체|삼성전자|기술|IT/, /휴대전화|휴대폰|스마트폰|통신|인터넷|디지털|온라인|컴퓨터|삼성전자|기술|카메라/],
];

/** 소재를 알 수 없을 때 카드 주제로 고르는 분야. 여기 없는 새 주제는 모든 글에서 찾는다. */
const BY_TOPIC: Record<string, readonly string[]> = {
  '먹거리': ['cur-snack', 'cur-ramen'], '장보기': ['cur-snack', 'cur-ramen', 'cur-seoul'], '경제': ['cur-snack', 'cur-ramen', 'cur-car'],
  '동네 풍경': ['cur-seoul', 'cur-busan'], '일상과 문화': ['cur-seoul', 'cur-books', 'cur-movies', 'cur-drama'],
  '교통과 여행': ['cur-car', 'cur-chuseok', 'cur-busan'], '디지털': ['cur-ai', 'cur-car'],
  '경기와 응원': ['cur-baseball'], '프로야구': ['cur-baseball'], '영화와 비디오': ['cur-movies', 'cur-drama'], '90년대 놀거리': ['cur-movies', 'cur-drama', 'cur-baseball'],
};

export interface SimilarStory { topic: string; topicTitle: string; title: string; year: string; href: string }

interface Piece { topic: string; title: string; date: string; anchor: string; words: Set<string>; body: string }
const bodyOf = (item: { title: string; short: string; caption: string; sections?: { heading: string; paragraphs: string[] }[] }, paragraphs: readonly string[]) =>
  [item.title, item.short, item.caption, ...paragraphs, ...(item.sections ?? []).flatMap(part => [part.heading, ...part.paragraphs])].join(' ');
const seen = new Map<string, number>();
const pieces: Piece[] = [
  ...snackStories.map(item => ({ topic: 'cur-snack', title: item.title, date: item.date, anchor: item.id, words: keywords({ title: `${item.title} ${item.short} ${item.caption}` }), body: bodyOf(item, item.paragraphs) })),
  ...episodes.map(item => {
    const index = seen.get(item.topic) ?? 0;
    seen.set(item.topic, index + 1);
    return { topic: item.topic, title: item.title, date: item.date, anchor: chapterId(item.topic, index), words: keywords({ title: `${item.title} ${item.short} ${item.caption}` }), body: bodyOf(item, [item.intro, item.ending]) };
  }),
];

type CardText = Pick<MemoryCard, 'title' | 'subject' | 'dateISO'>;
/** similar: 같은 분야의 글, related: 분야는 다르지만 관련된 글이 섞임. */
export type StoryMatch = 'similar' | 'related';

const lookup = <T>(table: readonly (readonly [RegExp, T])[], texts: readonly string[]) =>
  texts.map(text => table.find(([pattern]) => pattern.test(text))?.[1]).find(found => found !== undefined);

/**
 * 카드와 함께 볼 글. 자리를 비우지 않도록 네 단계로 넓혀 가며 채운다.
 * 같은 분야의 글 → 본문에서 같은 소재를 다룬 글 → 카드 주제에 가까운 글 → 가까운 때의 글.
 * 한 단계 안에서는 낱말이 겹치는 글, 그다음 시기가 가까운 글 순서다.
 */
export function similarStories(card: CardText, topic = '', limit = 2): { stories: SimilarStory[]; storyMatch: StoryMatch } {
  const { title, subject = '' } = card;
  // 좁은 소재는 제목이 더 정확하고, 넓은 소재는 주제어가 더 정확하다('월드컵' 카드 제목의 '279만원').
  const field = lookup(FIELDS, [title, subject]) ?? [];
  const mention = lookup(MENTIONS, [subject, title]);
  const near = BY_TOPIC[topic] ?? [];
  const words = keywords(card);
  const ranked = pieces.map(piece => {
    const mentioned = mention ? Math.min(2, piece.body.match(new RegExp(mention, 'g'))?.length ?? 0) : 0;
    return {
      piece, mentioned,
      step: field.includes(piece.topic) ? 0 : mentioned ? 1 : near.includes(piece.topic) ? 2 : 3,
      shared: [...piece.words].filter(word => words.has(word)).length,
      gap: dateGap(piece.date, card.dateISO),
    };
  }).sort((a, b) => a.step - b.step || b.shared - a.shared || (a.step === 1 ? b.mentioned - a.mentioned : 0) || a.gap - b.gap).slice(0, limit);
  return {
    storyMatch: ranked.every(row => row.step === 0) ? 'similar' : 'related',
    stories: ranked.map(({ piece }) => ({
      topic: piece.topic, title: piece.title, year: piece.date.slice(0, 4),
      topicTitle: curations.find(item => item.id === piece.topic)?.title ?? '',
      href: `/timemachine/topic/${piece.topic}#${piece.anchor}`,
    })),
  };
}

'use client';

import { myeongdong } from './myeongdong';
import type { StoryConfig, Src as SrcT } from '../engine/types';
import { BigFact, CompareBars, DelegateGame, Envelopes, PartyCalc, PriceFlip, Quotes, Src } from '../engine/widgets';

const art = (key: string, date: string, title: string): SrcT => ({ date, title, url: `https://www.sedaily.com/article/${key}` });
const old = (url: string, date: string, title: string): SrcT => ({ url, date, title });

/* ───────────── 2. 연말 가성비 ───────────── */
const V = {
  buffet: art('20127630', '2026.12.17', '호텔 뷔페 23만원 시대…송년회는 2만원대 가성비 뷔페로'),
  group: art('20127593', '2026.12.16', "예산 초과 걱정 뚝…'단체 송년회' 뷔페 뜬다"),
  dupe: art('20128142', '2026.12.17', "생로랑맛 재킷, 샤넬맛 립밤…가성비로 멋내는 '듀프' 확산"),
  musinsa: art('20127919', '2026.12.17', '무신사 유즈드, 브랜드 재고도 판다…9개 브랜드 최대 90% 할인'),
  hotel25: old('http://www.sedaily.com/NewsView/2H0LBBS0YU', '2025.11.25', "4인 가족 특급호텔 뷔페 가면 '80만원' 훌쩍…그래도 '예약 폭주'"),
  cake25: old('http://www.sedaily.com/NewsView/2H0JXK594Y', '2025.11.22', "편의점 4900원 vs 호텔 50만원…'케이크 양극화'의 경제학"),
  home25: old('http://www.sedaily.com/NewsView/2H1UD36DHL', '2025.12.23', "불황에도 뜨겁다…크리스마스 케이크 '예약 전쟁'"),
};

export const yearEndValue: StoryConfig = {
  slug: 'year-end-value',
  kicker: 'LENS 인터랙티브 · 2026.12.17',
  title: '송년회 계산서는 왜 2만 원대가 됐을까',
  sub: '작년엔 호텔 아니면 집이었던 연말, 올해는 계산서를 미리 아는 쪽으로',
  accent: '#b45309', dark: '#231a14',
  intro: [
    '송년회 장소, 올해는 어디로 잡으셨어요?',
    '올해는 유독 뷔페 얘기가 많아요. 단체 예약이 확 늘었대요. 그런데 이게 그냥 "요즘 물가가 비싸서"로 끝나는 얘기일까요? 작년 이맘때 계산서부터 한 장씩 꺼내 볼게요.',
  ],
  stops: [
    {
      label: '2025.11', question: '비싸도 갈까?',
      talk: '작년 11월, 특급호텔 뷔페가 한 끼 20만 원을 넘겼어요. 4인 가족이면 80만 원이 훌쩍. 그런데도 연말 예약이 꽉 차서 자리가 없었대요.',
      card: { kind: 'receipt', head: '특급호텔 뷔페', title: '4인 가족 계산서', lines: [{ label: '1인', value: '20만 원 넘음' }, { label: '4인', value: '80만 원 훌쩍' }], foot: '그래도 예약 폭주' },
      src: V.hotel25,
    },
    {
      label: '2025.11', question: '같은 케이크, 약 100배 차이',
      talk: '케이크도 양극화였어요. 한쪽엔 편의점 4,900원짜리, 다른 쪽엔 서울신라호텔 50만 원짜리.',
      card: { kind: 'receipt', head: '크리스마스 케이크', title: '가격 양극단', lines: [{ label: '편의점', value: '4,900원' }, { label: '서울신라호텔', value: '500,000원' }] },
      src: V.cake25,
    },
    {
      label: '2025.12', question: '나갈까, 집에 있을까?',
      talk: '작년 크리스마스 직전엔 비싼 외식 대신 집에서 연말을 보내는 홈파티 수요가 늘었어요. 케이크·델리·장식 사전예약이 큰 폭으로 늘었고요.',
      card: { kind: 'receipt', head: '홈파티 장바구니', title: '비싼 외식 대신 집으로', lines: [{ label: '크리스마스 케이크', value: '예약↑' }, { label: '델리 상품', value: '예약↑' }, { label: '집꾸미기 장식', value: '매출↑' }] },
      src: V.home25,
    },
    {
      label: '2026.12', question: '여럿이, 예산 안에서',
      talk: '그리고 올해. 애슐리퀸즈 단체 이용이 38% 늘었고, 큰 모임일수록 더 많이 늘었어요. 1인당 얼마인지 미리 아니까요.',
      card: { kind: 'receipt', head: '애슐리퀸즈 12.1~15', title: '단체 송년회', lines: [{ label: '5인 이상 이용', value: '+38%' }, { label: '50인 이상 예약', value: '+51%' }, { label: '100인 이상 이용객', value: '+83%' }, { label: '빕스 오피스 단체예약', value: '+30% 이상' }] },
      src: V.buffet,
    },
  ],
  after: '작년엔 호텔에 가거나 아예 집으로 들어갔다면, 올해는 여럿이 모이되 계산서를 미리 아는 쪽으로 왔어요.',
  aside: '기사를 나란히 놓고 읽은 해석이에요. 2025년 항목은 기사 도입부 기준이에요.',
  sections: [
    { title: '우리 팀 송년회, 어디서 하면 얼마?', node: <PartyCalc /> },
    {
      title: '계산서가 무거워진 이유',
      node: (
        <>
          <BigFact value="3.0" unit="%" label="지난달 외식 물가 상승률(1년 전 대비)" note="1년 1개월 만에 가장 높은 상승률" />
          <CompareBars
            a="2024년" b="2025년" unit="%"
            rows={[{ label: '회식 1인 2~5만 원', a: 54.2, b: 62.7 }, { label: '회식 1인 5만 원 이상', a: 13.1, b: 10.5 }]}
            srcNode={<Src>서울경제 2026.12.16 · 농식품부·aT 조사(2024년 값은 2025년 62.7%에서 8.5%포인트를 뺀 계산값)</Src>}
          />
        </>
      ),
    },
    {
      title: '가격표 뒤집기: 듀프',
      node: (
        <>
          <PriceFlip items={[
            { what: '숄더백', orig: '76만 원', origName: '포터 헬멧백', dupe: '3,900원', dupeName: '유니클로 숄더백' },
            { what: '재킷', orig: '990만 원', origName: '생로랑 재킷', dupe: '12만 원대', dupeName: '자라 인조가죽 점퍼' },
            { what: '입술', orig: '6만 원대', origName: '샤넬 립스틱', dupe: '1만 원대', dupeName: '클리오 크리스탈 글램 밤' },
          ]} />
          <Src>서울경제 2026.12.17 「생로랑맛 재킷, 샤넬맛 립밤…」 · 듀프 소비 긍정 48.8%, 부정 9.5%(엠브레인, 지난해 1,200명)</Src>
        </>
      ),
    },
  ],
  panel: {
    question: '송년회, 비싼 곳 한 번 vs 가성비로 여럿이?',
    remarks: [
      { who: 'minchul', role: '따져 보는 쪽', line: '숫자로 보면 설명이 돼요. 외식 물가는 1년 1개월 만에 가장 많이 올랐고, 1인 5만 원 넘게 쓰는 회식은 줄었어요. 예산을 미리 정할 수 있는 곳으로 가는 건 합리적이죠.', fact: '외식 물가 3.0%↑ · 1인 5만 원 이상 회식 13.1% → 10.5%' },
      { who: 'haeun', role: '사람 마음을 보는 쪽', line: '그래도 연말엔 특별하고 싶잖아요. 작년엔 비싸도 호텔 예약이 꽉 찼던 걸 보면, 특별한 하루엔 지갑을 여는 마음도 여전할 거예요.', fact: '2025.11 호텔 뷔페 20만 원 넘어도 예약 폭주' },
      { who: 'junseo', role: '실속 챙기는 쪽', line: '듀프가 재밌어요. 예전엔 숨겼는데 이제는 얼마나 싸게 샀는지가 자랑이래요.', fact: '듀프 소비 긍정 48.8%, 부정 9.5%(엠브레인)' },
      { who: 'soyul', role: '요즘 감각', line: '무신사가 브랜드 재고를 최대 90% 할인한대요. 비슷한 걸 싸게 살래, 진짜를 싸게 살래? 저는 둘 다 끌려요.', fact: '무신사 유즈드 개러지 세일 21~30일, 9개 브랜드 최대 90%' },
    ],
  },
  sources: [V.buffet, V.group, V.dupe, V.musinsa, V.hotel25, V.cake25, V.home25],
};

/* ───────────── 3. AI 비서 ───────────── */
const A = {
  hearts: art('20128160', '2026.12.17', "카카오 AI비서 '하츠' 이달말 첫 선"),
  bird: art('20127226', '2026.12.16', "네이버, AI 비서 '버드' 출시…'손안의 비서' 선점 경쟁 본격화"),
  gemini: art('20127263', '2026.12.16', "구글 '제미나이 에이전트' 韓 상륙…일정관리부터 쇼핑까지"),
  pickle: art('20127878', '2026.12.17', '피클, 한 달 새 이용자 100만 명 급증…AI 앱 시장은 챗GPT 독주'),
  eye: art('20127589', '2026.12.16', "[기자의 눈] '민폐형 AI 비서'가 안되려면"),
  g24: old('http://www.sedaily.com/NewsView/2DI3BLAIHT', '2024.12.12', "구글, 신형 AI '제미나이2.0' 공개…\"범용 AI 비서 가까워져\""),
  v24: old('http://www.sedaily.com/NewsView/2DIB73VO4A', '2024.12.29', "음성으로 'AI 비서' 호출…이동·운동 중에도 활용"),
  o25: old('http://www.sedaily.com/NewsView/2H1LLCAT8U', '2025.12.04', "울면서 오픈AI '올인'했는데, 돈 없어 '비상경영'"),
  n25: old('http://www.sedaily.com/NewsView/2H1R5G8K8F', '2025.12.16', "'지식인'으로 구글 검색 막은 네이버…제미나이엔 '초개인화' 꺼냈다"),
};

export const aiAssistant: StoryConfig = {
  slug: 'ai-assistant',
  kicker: 'LENS 인터랙티브 · 2026.12.17',
  title: 'AI 비서한테 어디까지 맡길 수 있을까',
  sub: '2년 전 "곧 온다"던 AI 비서가 이번 주 내 휴대폰으로 들어왔다',
  accent: '#4f46e5', dark: '#15142a',
  intro: [
    '이번 주, 휴대폰에 비서가 몇 명이나 생겼는지 아세요?',
    '구글, 네이버, 카카오, 오픈AI가 한 주 사이에 줄줄이 AI 비서를 내놨어요. 일정 잡고, 예약하고, 장보기까지 해 준대요. 근데 이 얘기, 처음 듣는 것 같지 않죠? 2년 전 대화부터 다시 열어 볼게요.',
  ],
  stops: [
    {
      label: '2024.12', question: '"곧 온다"던 비서',
      talk: '2년 전 12월, 구글이 제미나이 2.0과 함께 AI 에이전트(비서) 서비스를 공개했어요. "범용 AI 비서에 가까워졌다"는 평가였죠. 그달 말엔 손 안 대고 음성으로 비서를 부르는 기능이 속속 붙었어요.',
      card: { kind: 'chat', head: '2024년 12월', msgs: [{ from: 'news', text: '구글, 제미나이 2.0 공개 · AI 에이전트(비서) 서비스도' }, { from: 'me', text: '그래서 비서는 언제 와?' }, { from: 'news', text: '"범용 AI 비서 가까워져"' }, { from: 'news', text: '음성으로 AI 비서 호출 · 핸즈프리 기능 속속' }] },
      src: A.g24,
    },
    {
      label: '2025.12', question: '누가 먼저 쥐나',
      talk: '작년 12월은 회사들끼리 전쟁이었어요. 구글이 제미나이 3.0으로 몰아붙이자 오픈AI가 비상 경영을 선언했고, 네이버는 검색·블로그·지도 전반에 AI를 넣으며 맞섰어요.',
      card: { kind: 'chat', head: '2025년 12월', msgs: [{ from: 'news', text: '구글 제미나이 3.0 공세' }, { from: 'news', text: '오픈AI, 비상 경영 선언' }, { from: 'news', text: '네이버, 서비스 전반에 AI' }, { from: 'me', text: '나는 언제 쓰는데…' }] },
      src: A.o25,
    },
    {
      label: '2026.12', question: '이제 진짜 맡긴다',
      talk: '그리고 이번 주. 네이버 버드는 미용실 갈 때가 되면 먼저 예약을 제안하고, 승인하면 캘린더에 넣고 길까지 안내한대요. 구글 제미나이 에이전트(한국 등 4개국), 카카오 하츠(29일 비공개 베타), 오픈AI 닷츠(성수 체험 팝업)도 같은 주에 나왔어요.',
      card: { kind: 'chat', head: '2026년 12월 · 버드 예시 장면(연출)', msgs: [{ from: 'ai', text: '미용실 갈 때가 됐어요. 예약할까요?' }, { from: 'me', text: '응, 평소 가던 데로' }, { from: 'ai', text: '토요일 오후에 자리가 있어요. 예약을 확정할까요?' }, { from: 'me', text: '확정' }, { from: 'ai', text: '캘린더에 넣고, 당일 길 안내할게요.' }] },
      src: A.bird,
    },
  ],
  after: '2년 전엔 "곧 온다", 작년엔 "누가 쥐나", 올해는 "어디까지 맡기나". 질문이 회사에서 나로 내려왔어요.',
  aside: '해석이에요. 2024·2025년 내용은 기사 도입부 기준이고, 대화창은 기사 내용을 바탕으로 한 연출이에요.',
  sections: [
    {
      title: '나라면 어디까지 맡길까',
      node: (
        <DelegateGame tasks={[
          { id: 'cal', label: '일정 캘린더에 등록', approval: [] },
          { id: 'book', label: '미용실 예약 확정', approval: ['버드'] },
          { id: 'msg', label: '친구에게 메시지 보내기', approval: ['하츠(예정)', '제미나이 에이전트'] },
          { id: 'pay', label: '결제', approval: ['버드', '하츠(예정)', '제미나이 에이전트'] },
          { id: 'login', label: '로그인·본인 인증', approval: ['버드'] },
          { id: 'send', label: '송금', approval: ['하츠(예정)'] },
        ]} />
      ),
    },
    {
      title: '1년 전 오늘과 비교하면',
      node: (
        <CompareBars
          a="2025년 11월" b="2026년 11월" unit="만 명"
          rows={[
            { label: '챗GPT', a: 1481, b: 1885 },
            { label: '클로드', a: 26, b: 331 },
            { label: '코파일럿', a: 366, b: 215 },
            { label: '퍼플렉시티', a: 155, b: 105 },
            { label: '제미나이', a: 52, b: 89 },
          ]}
          srcNode={<Src>서울경제 2026.12.17 · 엠브레인 월간 이용자 수. 피클은 올해 10월 약 7만 → 11월 약 104만 명(1년 전 값 없음)</Src>}
        />
      ),
    },
    {
      title: '편리함의 청구서',
      node: (
        <>
          <BigFact value="88.8" unit="%" label="AI 비서의 전화를 받아 본 상담노동자" note="공공운수노조 국민건강보험고객센터지부, 상담노동자 439명 설문" />
          <Quotes items={[
            { q: '왜 제 AI 비서에 짜증을 낸 거죠?', who: '한 음식점 직원이 받은 항의(기자의 눈, 2026.12.16)' },
            { q: '내 비서가 누군가에게 민폐가 되지 않도록', who: '기자의 눈 마지막 문장 요지' },
          ]} />
          <Src>서울경제 2026.12.16 「[기자의 눈] 민폐형 AI 비서가 안되려면」 · 개인정보위, 연내 AI 에이전트 개인정보 처리 가이드라인 예정</Src>
        </>
      ),
    },
  ],
  panel: {
    question: 'AI 비서, 어디까지 믿어도 될까?',
    remarks: [
      { who: 'minchul', role: '따져 보는 쪽', line: '세 서비스 다 결제 같은 중요한 단계는 사람이 최종 승인하게 했어요. 아직은 "알아서 하는 비서"보다 "다 해 놓고 도장만 받는 비서"에 가까워요.', fact: '버드: 결제·예약 확정·로그인·본인 인증 최종 승인 / 하츠: 메시지·결제·송금 최종 승인 예정' },
      { who: 'haeun', role: '사람 마음을 보는 쪽', line: '전화 받는 쪽은요? 상담하는 분들 열에 아홉이 AI 비서 전화를 받아 봤대요. 내 편한 게 누군가에겐 일이 되는 거잖아요.', fact: '상담노동자 439명 중 88.8% AI 비서 전화 경험' },
      { who: 'junseo', role: '실속 챙기는 쪽', line: '쓸 사람은 이미 써요. 피클은 한 달 새 15배 가까이 늘었어요. 고민보다 손이 먼저 가는 거죠.', fact: '피클 월 이용자 10월 약 7만 → 11월 약 104만(엠브레인)' },
      { who: 'soyul', role: '요즘 감각', line: '60대 이용자가 제일 빨리 늘었다는 게 의외예요. 부모님 폰에 AI 비서가 들어가면 어떤 일이 생길까요?', fact: '60대 AI 앱 이용자 1년 새 29.0% 증가(277만 → 358만 명)' },
    ],
  },
  sources: [A.hearts, A.bird, A.gemini, A.pickle, A.eye, A.g24, A.v24, A.o25, A.n25],
};

/* ───────────── 4. 순채 열풍 ───────────── */
const S = {
  main: art('20127271', '2026.12.16', "전국 알바생 2340명도 \"고마워요, 순채씨\"…3500만뷰 대박에 이삭토스트가 쏜 선물은"),
  why: art('20127676', '2026.12.17', "전국적 '순채 열풍' 이유는(사실 수치만 사용)"),
};

export const soonchae: StoryConfig = {
  slug: 'soonchae',
  kicker: 'LENS 인터랙티브 · 2026.12.17',
  title: '알바생 영상 한 편이 바꾼 3주',
  sub: '토스트 굽는 1인칭 영상이 매출과 앱 이용자, 감사 봉투까지 바꿨다',
  accent: '#d97706', dark: '#231709',
  intro: [
    '혹시 "순채"라는 말 들어 보셨어요?',
    '토스트 가게에서 4년째 일하는 알바생이 자기 시점으로 찍은 영상이 3,500만 뷰를 넘겼어요. 작년 이맘때 이삭토스트 기사는 찾아봐도 없었어요. 그래서 이번엔 1년 전 대신 3주 전부터, 주문표를 한 장씩 넘겨 볼게요.',
  ],
  rewindNote: '1년 전 비교는 앱 이용자 수(모바일인덱스) 한 가지만 기사로 확인돼요.',
  stops: [
    { label: '11.23', question: '신메뉴 하나', talk: '시작은 평범했어요. 신메뉴 햄치즈 베이글 출시.', card: { kind: 'ticket', head: 'ORDER · 11월 23일', big: '햄치즈 베이글', bigLabel: '신메뉴 출시' }, src: S.main },
    { label: '11.25', question: '1인칭 알바생 시점', talk: "유튜브 채널 '이순채'에 영상이 올라와요. 쉴 새 없는 주문에도 능숙하게 토스트를 굽고 포장하는 4년 차 알바생의 손.", card: { kind: 'ticket', head: 'ORDER · 11월 25일', big: '1인칭 영상', bigLabel: "유튜브 '이순채' 첫 영상", lines: [{ label: '근무 경력', value: '4년째' }] }, src: S.main },
    { label: '12.4', question: '본사가 찾아왔다', talk: '본사가 매장을 찾아 포상금 500만 원(실수령액 기준)과 "일당백상"을 줬어요.', card: { kind: 'ticket', head: 'ORDER · 12월 4일', big: '500만 원', bigLabel: '영상 주인공 포상금(실수령)', lines: [{ label: '상', value: '일당백상' }] }, src: S.main },
    { label: '12.7', question: '후속 영상', talk: '후속 영상까지 입소문을 타면서 두 영상 누적 조회수가 3,500만 회를 넘었어요.', card: { kind: 'ticket', head: 'ORDER · 12월 7일', big: '3,500만', bigLabel: '두 영상 누적 조회수(회)' }, src: S.main },
    { label: '12.12', question: '역대 최대', talk: '브랜드 출범 이후 역대 최대 일매출. 같은 날 앱 이용자는 12,275명으로 조사 기간 최고였어요.', card: { kind: 'ticket', head: 'ORDER · 12월 12일', big: '역대 최대', bigLabel: '브랜드 출범 이후 일매출', lines: [{ label: '앱 일간 이용자', value: '12,275명' }, { label: '햄치즈 베이글(2주)', value: '31만 개+' }] }, src: S.why },
    { label: '12.15', question: '알바생에게도', talk: '전국 913개 매장 알바생 2,340여 명에게 올리브영 상품권 4,680만 원어치. 1인당 2만 원꼴이에요.', card: { kind: 'ticket', head: 'ORDER · 12월 15일', big: '2,340명', bigLabel: '전국 알바생에게 감사 선물', lines: [{ label: '매장', value: '913곳' }, { label: '총액', value: '4,680만 원' }] }, src: S.main },
  ],
  after: '3주 만에 신메뉴 출시에서 역대 최대 매출까지. 그리고 고마움이 위에서 아래로, 주인공에서 점주로, 다시 알바생 전체로 내려갔어요.',
  sections: [
    {
      title: '1년 전 같은 기간과 비교하면',
      node: (
        <CompareBars
          a="2025년" b="2026년" unit="명"
          rows={[{ label: '12/1~13 일평균', a: 3238, b: 9356 }, { label: '12/10 하루', a: 2760, b: 12052 }]}
          srcNode={<Src>서울경제 2026.12.17 · 모바일인덱스, 이삭토스트 앱 활성 이용자(일평균 188.9% 증가, 12/10은 약 4.4배)</Src>}
        />
      ),
    },
    {
      title: '감사 봉투 열어 보기',
      node: (
        <>
          <Envelopes
            items={[
              { to: '영상 주인공', amount: 500, detail: '포상금(실수령액 기준) · 12.4' },
              { to: '전국 가맹점', amount: 7000, detail: '홍삼 선물 세트어치' },
              { to: '알바생 2,340여 명', amount: 4680, detail: '올리브영 상품권 · 1인 2만 원꼴' },
            ]}
            totalNote="(합계는 기사 수치를 더한 계산값이에요.)"
          />
          <Src>서울경제 2026.12.16 「전국 알바생 2340명도 고마워요, 순채씨」</Src>
        </>
      ),
    },
    {
      title: '열풍 뒤의 현장',
      node: (
        <>
          <Quotes items={[
            { q: '5시간 만에 180만원어치를 팔고 가게 문을 닫았다', who: '한 매장 근무자' },
            { q: '화장실도 못 가고 밥도 못 먹는데 기분은 날아갈 것 같다', who: '경남 창원의 한 점주' },
            { q: '한 번도 붙이지 않았던 파스를 붙였다', who: '한 매장 근무자' },
          ]} />
          <Src>서울경제 2026.12.16 · 일부 매장은 재료가 떨어져 영업시간을 줄이거나 배달을 잠시 멈춤</Src>
        </>
      ),
    },
  ],
  panel: {
    question: '토스트 굽는 영상 한 편에 왜 이렇게 열광할까?',
    remarks: [
      { who: 'minchul', role: '따져 보는 쪽', line: '홍보 효과는 숫자로 분명해요. 첫 주 매출 27%, 앱 이용자는 작년 같은 기간의 세 배 가까이. 광고비로 사기 어려운 숫자죠.', fact: '12월 첫 주 일평균 매출 11월 대비 약 27%↑ · 앱 일평균 이용자 188.9%↑' },
      { who: 'haeun', role: '사람 마음을 보는 쪽', line: '한 누리꾼이 "최선을 다해 하루하루 사는 평범한 시민들이 자기 모습을 보는 것 같다"고 했대요. 저는 그게 답 같아요.', fact: '누리꾼 반응(서울경제 2026.12.17)' },
      { who: 'junseo', role: '실속 챙기는 쪽', line: '현장은 녹초예요. 5시간에 180만 원어치 팔고 문 닫았다는 얘기도 있어요. 그래서 본사가 알바생까지 챙긴 게 의미가 있죠.', fact: '알바생 2,340여 명에 상품권 4,680만 원어치' },
      { who: 'soyul', role: '요즘 감각', line: '"일 잘하면 이제 순채라고 부르자"래요. "혜자"처럼 단어가 하나 생기는 걸까요? 순채 챌린지도 다른 업종으로 번지고 있고요.', fact: '메가커피 알바생 근무 영상 조회수 50만 회 등 순채 챌린지 확산' },
    ],
  },
  sources: [S.main, S.why],
};

export const STORIES: Record<string, StoryConfig> = {
  [myeongdong.slug]: myeongdong,
  [yearEndValue.slug]: yearEndValue,
  [aiAssistant.slug]: aiAssistant,
  [soonchae.slug]: soonchae,
};

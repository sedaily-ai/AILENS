// 단독 ‘원화’와 ‘환율’은 원화코인·전환율·다른 통화 기사에도 등장한다.
const usdKrw = /(?:^|[^가-힣])(?:원(?:화)?\s*[·/・-]?\s*달러|달러\s*[·/・-]?\s*원(?:화)?(?=$|[^가-힣]|환율|은|이|을)|(?:원화|달러)\s*환율|원화\s*(?:강세|약세|가치|절상|절하))|^환율\s*\d[\d,]*원/;

const bank = { source: '한국은행 ECOS', url: 'https://ecos.bok.or.kr/' };
export const indicators = [
  { slug: 'mortgage', title: '주택담보대출 평균 금리', match: /주택담보|주담대|대출금리|대출 금리|코픽스/, ...bank,
    description: '예금은행 신규 주택담보대출의 월별 평균 금리를 직전 관측월과 비교합니다. 개인별 약정 금리는 상품과 우대 조건에 따라 달라집니다.' },
  { slug: 'base-rate', title: '한국은행 기준금리', match: /기준금리|금통위|금융통화위원회/, ...bank,
    description: '한국은행 기준금리를 자료에 표시된 기준월로 확인합니다. 대출 금리와 구분해 보세요. 기준월 이후의 결정은 한국은행 발표를 확인하세요.' },
  { slug: 'usd-krw', title: '원·달러 환율', match: usdKrw, ...bank,
    description: '미국 달러 1달러당 원화 매매기준율을 직전 관측일과 비교합니다. 실제 환전 금액은 수수료와 환율 우대에 따라 달라집니다.' },
  { slug: 'fuel', title: '서울 자치구별 휘발유 가격', match: /휘발유|국제유가|기름값|주유소/, source: '한국석유공사 오피넷', url: 'https://www.opinet.co.kr/',
    description: '서울 자치구별 보통휘발유 평균 가격을 리터당 원 단위로 확인합니다. 조회 시점의 구 평균과 개별 주유소의 판매 가격은 다를 수 있습니다.' },
  { slug: 'earnings', title: '주요 기업 영업이익', match: /영업이익|분기 실적|실적 발표|실적발표/, source: '금융감독원 DART', url: 'https://dart.fss.or.kr/',
    description: 'MY LENS 수록 기업의 분기별 영업이익과 공시일을 확인합니다. 회사별 결산 시점과 정정 공시 여부는 연결된 원문에서 확인하세요.' },
];
export type Indicator = typeof indicators[number];
export const indicatorPath = (slug: string) => '/mylens/indicators/' + slug;

import { yenLetters } from './travel/letters';
import { exchangeHistory } from './exchangeHistory';
import { todayKST } from './travel/trip';
import tokyo from './travel/tokyo.json';
import { PersonalHome } from './PersonalHome';
import { indicators } from '@/shared/constants/publicIndicators';
import { fetchFeed } from '@/features/living-economy/server/feeds';
import { observations } from '@/features/living-economy/server/observations';
import { IndicatorSummary } from './IndicatorSummary';
import { LivingDashboard } from '@/widgets/LivingDashboard/LivingDashboard';
import { serviceMeta, ServiceSchema } from '@/shared/lib/seo/meta/servicePage';

const page = {
  path: '/mylens', title: 'MY LENS 생활경제 · 내 관심 리포트와 경제 브리핑',
  description: '서울경제 MY LENS에서 여행, 주택, 투자 등 관심사를 선택하고 환율, 대출 금리, 지역별 기름값과 기업 공시를 비교해 보세요. 오늘의 브리핑과 경제 달력에서 지표별 출처와 기준일을 함께 살펴볼 수 있습니다.',
  image: '/mylens/images/kkachi-hero.jpg', imageAlt: 'MY LENS 생활경제 브리핑의 까치',
};

const briefing = { ...page, citations: [...new Set(indicators.map(i => i.url))] };
export const metadata = serviceMeta(briefing);
export const revalidate = 120;
export default async function Page() {
  const [live,cards] = await Promise.all([fetchFeed('live'),fetchFeed('cards')]);
  const points = Object.fromEntries(indicators.map(i => [i.slug, observations(i.slug, live).slice(0,3)]));
  const raw = (live as { travel?: { yen?: unknown } } | null)?.travel?.yen;
  const yen = exchangeHistory(raw,todayKST());
  return <>
    <ServiceSchema page={briefing} />
    <LivingDashboard summary={<IndicatorSummary points={points} yen={yen}/>}>
      <PersonalHome edition={{points, yen, letter:yenLetters(cards)[0], tokyo:process.env.NODE_ENV === 'development' ? tokyo : undefined}} />
    </LivingDashboard>
  </>;
}

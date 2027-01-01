import { JourneyHome } from '@/widgets/TimemachinePage/journey/JourneyHome';
import { kstTodayStr } from '@/shared/lib/date/date';
import { serviceMeta, ServiceSchema } from '@/shared/lib/seo/meta/servicePage';
import { machine } from '../cards/collection';

const page = {
  path: '/timemachine/memories', title: '그때 그 시절 · 서울경제 타임머신',
  description: '20년 전 오늘의 신문과 카드뉴스를 만나 보세요. 보도 연도와 주제를 선택하면 당시의 생활과 경제를 다룬 서울경제 기사와 지면을 찾아볼 수 있습니다.',
  image: '/timemachine/cards/2005.webp', imageAlt: '싸이월드 미니홈피 배경음악 판매 순위 카드뉴스',
};
export const metadata = serviceMeta(page);
export const revalidate = 300;

export default function Page() {
  return <>
    <ServiceSchema page={page} type="CollectionPage" parents={[machine]} />
    <JourneyHome today={kstTodayStr()} />
  </>;
}

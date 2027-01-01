import { TimemachineDial } from '@/widgets/TimemachinePage';
import { previewCards } from '@/widgets/TimemachinePage/journey/archiveSource';
import { serviceMeta, ServiceSchema } from '@/shared/lib/seo/meta/servicePage';
import { sceneImage } from '@/features/news-feed/components/memory/data/dialStories';

const page = {
  path: '/timemachine', title: '타임머신 · 날짜별 서울경제 신문 1면과 카드뉴스',
  description: '1960년 8월 1일 서울경제 창간호부터 날짜를 골라 당시 신문 1면을 펼쳐 보세요. 시대별 이야기와 옛 기사로 만든 카드뉴스도 볼 수 있습니다.',
  image: sceneImage(1960), imageAlt: '1960년 서울의 거리를 재구성한 AI 삽화',
};
export const metadata = serviceMeta(page);
export const revalidate = 300;

export default async function Page() {
  return <>
    <ServiceSchema page={page} type="CollectionPage" />
    <TimemachineDial cards={await previewCards()} />
  </>;
}

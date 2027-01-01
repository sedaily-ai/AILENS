import { sceneImage, sources } from '@/features/news-feed/components/memory/data/dialStories';
import { yearPath } from '@/widgets/TimemachinePage/journey/publicCards';
import { cardsPath } from '@/widgets/TimemachinePage/journey/memoryCardData';

export const machine = { path: '/timemachine', title: '타임머신' };
export const collection = {
  path: cardsPath, title: '서울경제 연도별 카드뉴스',
  description: '서울경제신문의 과거 기사와 지면을 연도별로 찾아보세요. 카드마다 당시 보도일과 자료 출처, AI로 재구성한 삽화를 함께 제공합니다.',
  image: '/timemachine/cards/2005.webp', imageAlt: '싸이월드 미니홈피 배경음악 판매 순위 카드뉴스',
};
export function yearPage(year: string) {
  const scene = sources.get(Number(year));
  return {
    ...(scene && { image: sceneImage(scene.year), imageAlt: scene.title + ' · AI 시대 풍경' }),
    path: yearPath(year), title: year + '년 서울경제 카드뉴스',
    description: year + '년 서울경제가 보도한 경제와 생활 이야기를 날짜순으로 모았습니다. 제목을 누르면 AI 삽화와 원자료를 볼 수 있습니다.',
  };
}

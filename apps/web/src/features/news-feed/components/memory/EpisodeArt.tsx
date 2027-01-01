import {
  Armchair, Award, Banknote, BatteryCharging, BookOpen, Bus, Camera, CarFront,
  Clapperboard, Cpu, Gift, Medal, Monitor, Newspaper,
  Ship, ShoppingBag, Snowflake, Soup, TrainFront, Trophy, Tv,
  Type, Umbrella, Users, Watch, Waves, Wheat, Wind, type LucideIcon,
} from 'lucide-react';
import type { Episode } from './data/episodes';
import s from './topicStories.module.css';

const symbols: Record<string, LucideIcon> = {
  '매각 검토': Banknote, 구조조정안: Newspaper, 사인볼: Gift, '잠실 원정': TrainFront,
  '대구 4차전': Trophy, '56호': Award, 애너하임: Camera, 베이징: Medal, 시구: Camera,
  '7차전': Trophy, 어린이날: Gift, '입장 제한': Armchair, '창단 첫해': Trophy, 봄밤: Users,
  응원단: Users, '열 번째 팀': Award, 매표소: Armchair, 스몰볼: Banknote, 직함: Newspaper,
  '유통 맞수': ShoppingBag, '겨울 바자': Gift, 추신수: Medal, '2루 베이스': Camera, '인사 명단': Newspaper,
  '두 자릿수': Medal, '통산 100승': Award, 완봉: Trophy, '두 나라': Camera, '좌석 배달': Soup,
  '선수 계약': Banknote, 시간승: Watch, '대국 전날': Users, '두 번째 판': Newspaper, '마지막 판': Camera,
  주식시장: Banknote, 독학: Cpu, 노벨화학상: Award, 겨울연가: Snowflake, 편성표: Tv,
  샹젤리제: Users, 광화문: Camera, 취화선: Award, 올드보이: Clapperboard, 영사실: Monitor,
  관람료: Banknote, 평화시장: ShoppingBag, 모전교: Users, '겨울 물길': Snowflake, '한강 수위': Waves,
  '피서 인파': Umbrella, '항구의 점': Ship, '새 학기': BookOpen, 인터넷서점: Monitor, 손글씨: Type,
  '수출 명단': Ship, '초코파이 지수': Banknote, '첫 봉지': Wheat, '분말 소스': Soup, '충전 시연': BatteryCharging,
  '예매 달력': Watch, 천안행: TrainFront, '다섯 사람': Users, 우편집중국: Gift, '예매 첫날': Users,
  승강장: TrainFront, '명동의 기온': Snowflake,
  개막전: Users, 무관중: Armchair, 대표팀: Medal, 밀가루: Wheat, 포장지: ShoppingBag,
  새우깡: Soup, 광고: Umbrella, 타이포그래피: Type, 전기차: BatteryCharging, 복원: CarFront,
  '영상 편지': Monitor, 귀성길: Bus, '새해 인사': Gift, 세뱃돈: Banknote, 구독료: Newspaper,
  '겨울 광고': Snowflake, '약속 장소': Users, 손목시계: Watch, 청계천: Waves, 남포동: Clapperboard,
  신항: Ship, 태풍: Wind, 채식주의자: BookOpen, 노벨문학상: Award, 기생충: Clapperboard,
  '오징어 게임': Tv, '첫 대국': Camera, 제4국: Medal, 딥시크: Cpu, 광주: Trophy, 대구: Trophy,
  원정길: TrainFront, '29년': Trophy, '상대 투수': Medal, '구단 인수': ShoppingBag, 류현진: Award,
};

/** 회차마다 다른 기념 우표. 제호나 사진 대신 글 소재를 그림으로 표시한다. */
export function EpisodeArt({ episode }: { episode: Episode }) {
  const Icon = symbols[episode.short] ?? Newspaper;
  return <span className={s.art} aria-hidden>
    <span className={s.stamp}>
      <Icon strokeWidth={1.65} />
      <b>{episode.date.slice(0, 4)}</b>
    </span>
  </span>;
}

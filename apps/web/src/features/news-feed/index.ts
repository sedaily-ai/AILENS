export { NewsFeedTab } from './components/NewsFeedTab';
export type { LatestItem } from './components/sections/HomeLatest';
// 레터 본문 퀴즈·투표 블록. 관리자 에디터의 AI 퀴즈(admin aiQuizExtension·AiQuizFields)가 이 모양에 맞춰 저장한다.
// 지금 웹에서 렌더하는 곳은 없지만, 관리자 기능이 기대하는 렌더러라 2026-10-20 기능 다이어트에서 남겼다.
export { InteractiveBlock } from './components/cards/InteractiveBlock';
export type { InteractiveBlockData } from './components/cards/InteractiveBlock';
export { NewsletterCTA } from './components/NewsletterCTA';

// "지난 지면" 페이지(app/(content)/paper/[date])가 홈과 같은 4탭 카드를 재사용한다(variant="archive").
export { LensPreviewSection } from './components/sections/LensPreviewSection';

// 서울경제 타임머신: 나만의 1면 × 추억 영수증(PR #333 스펙 Phase 1) — 입력 /timemachine, 결과 /timemachine/result, 컬렉션·서랍.
export { MemoryMaker } from './components/memory/MemoryMaker';
export { MemoryPrinter } from './components/memory/MemoryPrinter';
export { MemoryStreet } from './components/memory/street/MemoryStreet';
export { MemoryResult } from './components/memory/MemoryResult';
export { MemoryCollections, JourneyDrawer, JourneyDecks } from './components/memory/MemoryCollections';
export { MyVaultPreview } from './components/memory/MyVaultSection';
export { MyAlbum } from './components/memory/MyAlbum';
export { CurationShelf } from './components/memory/CurationShelf';
export { TopicRoom } from './components/memory/TopicRoom';
export { PaperStack } from './components/memory/PaperStack';
export { useDrawer } from './components/memory/lib/memoryStore';
export { FilterPanel } from './components/memory/FilterPanel';
export { Pager } from './components/memory/Pager';
export { PreviewShelf } from './components/memory/PreviewShelf';
export { MemoryNav } from './components/memory/MemoryNav';
export { MEMORY_PATHS } from './components/memory/data/memoryRoutes';
export { memoryRootClass, memoryPageClass } from './components/memory/memoryTheme';

// 에디터 톡(app 레이어가 조립)이 메인과 같은 문장을 보이게 하는 함수.
export { loadEditorPicks } from './lib/editorPicks';
export { plainHeadline } from './lib/plainHeadline';
export type { EditorPick, EditorPicks } from './lib/editorPicks';

export { BirthEditionDialog } from './components/sections/BirthEditionDialog';
export { BirthdayInvitation, BirthdayDeck } from './components/sections/BirthdayInvitation';
export { FrontStory } from './components/sections/ArticleLenses';
export type { DayCard, DayCards, StoryColumn } from './lib/dayCard';
export { pickSection } from './lib/paperSections';
export { LivingSlot } from './components/sections/LivingSlot';

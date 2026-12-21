export { NewsFeedTab } from './components/NewsFeedTab';
// 레터 본문 퀴즈·투표 블록. 관리자 에디터의 AI 퀴즈(admin aiQuizExtension·AiQuizFields)가 이 모양에 맞춰 저장한다.
// 지금 웹에서 렌더하는 곳은 없지만, 관리자 기능이 기대하는 렌더러라 2026-10-20 기능 다이어트에서 남겼다.
export { InteractiveBlock } from './components/cards/InteractiveBlock';
export type { InteractiveBlockData } from './components/cards/InteractiveBlock';
export { NewsletterCTA } from './components/NewsletterCTA';

// "지난 지면" 페이지(app/(content)/paper/[date])가 홈과 같은 4탭 카드를 재사용한다(variant="archive").
export { LensPreviewSection } from './components/sections/LensPreviewSection';

export { default as BirthdayMarket } from './components/birthday/BirthdayMarket';
export { BIRTHDAY_MARKET_PATH, RECEIPT_COLLECTION_PATH } from './components/birthday/data/birthdayRoutes';
// 영수증 수첩(/birthday-market/collection) — 모은 영수증과 연대별 도장판.
export { BirthdayCollection } from './components/birthday/BirthdayCollection';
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
export { MemoryNav } from './components/memory/MemoryNav';
export { MEMORY_PATHS } from './components/memory/data/memoryRoutes';
export { memoryRootClass, memoryPageClass } from './components/memory/memoryTheme';
// 그날 신문 카드의 QR이 여는 도착 페이지(/birthday-market/날짜). 주소 검증·제목은 서버 라우트도 쓰므로 훅이 없는 파일에서만 내보낸다.
export { BirthdayArrival } from './components/birthday/BirthdayArrival';
export { ARRIVAL_DESCRIPTION, arrivalTitle, parseArrivalDate } from './components/birthday/lib/birthdayArrival';

// 캐릭터 챗(app 레이어가 조립)이 에디터별 '지금 이야기 중인 주제'를 고를 때 쓰는 취향 분류 — 순수 함수.
export { dayTakesOf } from './lib/paperLenses';
export type { DayItem } from './lib/paperLenses';

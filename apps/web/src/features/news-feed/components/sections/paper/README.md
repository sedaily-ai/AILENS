# 홈과 지난 지면

홈은 [FeedPage](../../../../../widgets/FeedPage/FeedPage.tsx)에서 [NewsFeedTab](../../NewsFeedTab.tsx)을 거쳐 [LensPreviewSection](../LensPreviewSection.tsx)에 도달합니다. 지난 지면은 [PaperDayClient](../../../../../app/%28content%29/paper/PaperDayClient.tsx)가 같은 컴포넌트에 날짜 선택기를 전달합니다.

| 바꾸려는 것 | 담당 파일 |
|---|---|
| 지면별 기사 선택과 정렬 | [paperSections.ts](../../../lib/paperSections.ts) |
| 휴간일과 최근 지면 날짜 | [homeEdition.ts](../../../../../shared/lib/content/homeEdition.ts) |
| 기본 홈의 대표 기사와 옆 칸 | [PaperDashboard.tsx](../PaperDashboard.tsx) |
| 지난 지면의 여러 단 배치와 사진 중복 방지 | [ArchivePaper.tsx](ArchivePaper.tsx) |
| 제목·부제·문장 경계·날짜 표기 | [paperText.ts](paperText.ts)와 [단위 테스트](paperText.test.ts) |
| 종이 질감과 색상 | [paperTheme.ts](paperTheme.ts) |
| 지면별 동적 스타일과 기본 홈 전용 스타일 | [paperStyles.ts](paperStyles.ts) · [HomePaper.module.css](../HomePaper.module.css) |

날짜 이동은 지난 지면의 [PaperDateNav](../../../../../app/%28content%29/paper/PaperDateNav.tsx)가 담당합니다. 날짜와 지면의 조합은 [서버 렌더링 테스트](../paperDate.test.ts)에서 확인합니다.

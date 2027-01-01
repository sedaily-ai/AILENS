import { ARTICLE_LENSES_CSS } from '../ArticleLenses';
import { PAPER_TAKES_CSS } from '../PaperTakes';
import { LOOKS, PAPER_GRAIN, type PaperColors, type LookKey } from './paperTheme';

export function paperStyles(PAPER: PaperColors, look: LookKey) {
  return `
        /* 지면 탭 — 세리프 라벨 + 잉크색 밑줄, 미끄러지는 인디케이터
           (2026-09-30 최종 정리). */
        /* 선(스트로크) 체계 — 2026-12-16 정리. 지면 안의 모든 선은 아래 네 가지 중 하나다.
           ① 굵은 선 2px 먹색: 날짜 띠 윗선(1px과 겹쳐 이중선), 선택된 탭 밑줄, 오른쪽 단 부제 막대, 입력칸 포커스
           ② 기본 선 1px 먹색: 가로 구획(날짜 띠 아래, 톱 제목 아래, 2~4번 기사 위, 타임머신 위)
           ⑤ 상자·버튼 테두리 1px 회색(meta) + 안의 글자·화살표는 먹색: 날짜 이동 ◀▶, 1면 보기, 제호 양옆 상자(실사형).
              먹색 테두리는 무거워 보여서(2026-12-16 피드백) 회색으로 낮추고, 마우스를 올리면 먹색으로 채운다.
           ③ 가는 선 1px 연회색(hair): 세로 단 구분 전부, 기사 안의 가로 구분, 탭 사이 짧은 칸막이
           ④ 사진 테두리 1px 반투명 먹색(안쪽): 사진·지면 이미지 모두
           모서리는 지면 안에서 모두 직각(0). 1.5px·3px·4px처럼 이 넷 밖의 굵기는 쓰지 않는다. */
        ${ARTICLE_LENSES_CSS}
        ${PAPER_TAKES_CSS}
        .sp-ht::before { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none; box-shadow: inset 0 0 0 1px rgba(0,0,0,.09); }
        /* 탭·날짜 전환: 가벼운 슬라이드 + 페이드 */
        .lz-turn { animation: lz-fade .16s ease-out both; }
        @keyframes lz-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .lz-turn { animation: none !important; } }
        /* 제호(nameplate) — 가운데 큰 명조 제호 + 한 줄 부제. 그 아래 날짜 띠는 굵은선(3px)+가는선(1px) 이중 괘선으로 위를 막고 가는선으로 아래를 닫는다. */
        .lz-np { display: grid; grid-template-columns: 1fr auto 1fr; align-items: end; gap: 16px; text-align: center; padding: 2px 0 12px; }
        .lz-np-center { grid-column: 2; }
        .lz-ear { display: flex; flex-direction: column; gap: 3px; max-width: 190px; padding: 2px 0 2px 10px; border-left: 1px solid ${PAPER.hair}; text-align: left; }
        .lz-ear-l { justify-self: start; }
        .lz-ear-k { font-size: 10px; font-weight: 700; letter-spacing: .16em; color: ${PAPER.meta}; }
        .lz-ear-v { font-family: 'Noto Serif KR', serif; font-size: 12.5px; font-weight: 600; line-height: 1.4; color: ${PAPER.inkSoft}; word-break: keep-all; }
        @media (max-width: 760px) { .lz-ear { display: none; } .lz-np { grid-template-columns: 1fr; } .lz-np-center { grid-column: 1; } }
        .lz-np-title { display: block; font-family: 'Noto Serif KR', serif; font-weight: 900; font-size: clamp(30px, 4.6vw, 46px); line-height: 1; letter-spacing: .12em; color: ${PAPER.ink}; }
        .lz-orn { display: inline-block; margin: 0 .8em; font-size: 8px; vertical-align: 2px; letter-spacing: 0; color: ${PAPER.meta}; }
        .lz-np-sub { display: block; margin-top: 8px; font-size: 12px; font-weight: 600; letter-spacing: .22em; color: ${PAPER.meta}; }
        .lz-mast { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 12px; padding: 6px 0; margin-bottom: 0; position: relative;
          border-top: 2px solid ${PAPER.rule}; border-bottom: 1px solid ${PAPER.rule}; }
        .lz-mast::before { content: ''; position: absolute; left: 0; right: 0; top: -5px; border-top: 1px solid ${PAPER.rule}; }
        .lz-mast-l { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
        .lz-mast > :last-child { justify-self: end; }
        .lz-founded { margin-right: 10px; padding-right: 12px; border-right: 1px solid ${PAPER.hair}; font-size: 11.5px; font-weight: 500; letter-spacing: .02em; color: ${PAPER.meta}; white-space: nowrap; }
        @media (max-width: 1100px) { .lz-founded { display: none; } }
        .lz-mast-link { color: ${PAPER.ink}; font-size: 13.5px; font-weight: 700; text-decoration: none; margin-left: 6px; border-bottom: 1px solid transparent; }
        .lz-mast-link:hover { border-bottom-color: ${PAPER.ink}; }
        /* 지면 탭(2026-12-16 시안 B) — 신문 섹션 색인처럼 4칸 고정 그리드. 칸마다 섹션명(명조).
           선택된 칸은 위쪽 남색 굵은 띠 + 살짝 짙은 종이색, 칸 사이는 세로 가는 괘선. */
        /* 면 색인(2026-12-16 B-3) — 큰 4칸 탭 대신 실제 지면의 면 표시처럼 한 줄 글자. 선 두께 체계: 굵은선 2px(제호 아래)만, 나머지는 1px.
           선택된 면 = 먹색 굵은 글자 + 글자 폭만큼 1.5px 밑줄(배경색·굵은 띠 없음). */
        .lz-tabbar { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; margin: 0 0 20px; border-bottom: 1px solid ${PAPER.hair}; }
        .lz-tabbar .lz-tabs { margin: 0; border-bottom: 0; min-width: 0; }
        .lz-tabs { display: flex; align-items: stretch; gap: 0; margin: 0 0 20px; border-bottom: 1px solid ${PAPER.hair}; overflow-x: auto; scrollbar-width: none; }
        .lz-tabs::-webkit-scrollbar { display: none; }
        .lz-tab { position: relative; display: inline-flex; align-items: baseline; gap: 7px; flex: none; padding: 11px 18px 10px; border: none; border-radius: 0; background: transparent;
          font-family: inherit; cursor: pointer; color: ${PAPER.meta}; transition: color .18s ease; }
        .lz-tab:first-child { padding-left: 0; }
        .lz-tab + .lz-tab::before { content: ''; position: absolute; left: 0; top: 50%; height: 11px; margin-top: -5px; border-left: 1px solid ${PAPER.hair}; }
        .lz-tab::after { content: ''; position: absolute; left: 18px; right: 18px; bottom: -1px; height: 2px; background: ${PAPER.ink}; transform: scaleX(0); transform-origin: left; transition: transform .22s cubic-bezier(.4,0,.2,1); }
        .lz-tab:first-child::after { left: 0; }
        .lz-tab:hover { color: ${PAPER.ink}; }
        .lz-tab.is-active { color: ${PAPER.ink}; }
        .lz-tab.is-active::after { transform: scaleX(1); }
        .lz-tab:focus-visible { outline: 1px solid ${PAPER.ink}; outline-offset: -1px; }
        .lz-tab-name { font-size: 14.5px; font-weight: 600; letter-spacing: -.015em; white-space: nowrap; }
        .lz-tab.is-active .lz-tab-name { font-weight: 800; }
        @media (max-width: 560px) { .lz-tab { padding: 10px 12px 9px; } .lz-tab::after { left: 12px; right: 12px; } .lz-tab-name { font-size: 14px; } }
        @media (prefers-reduced-motion: reduce) { .lz-tab::after { transition: none; } }

        /* 4차 리디자인(2026-09-30, 사용자 지적 — "카드 세로 길이가.. 지면
           신문이 어떻게 배치돼있나요?"). 실제 신문 지면은 좌우 2단 분할이
           아니라 컬럼 그리드다 — 리드 기사가 여러 컬럼 폭 + 큰 사진으로
           위쪽 전체를 차지하고, 작은 기사들은 그 아래 좁은 컬럼으로
           나열된다(대칭 그리드가 아니라 "위 크게, 아래 여러 개"). 왼쪽
           작은 사진+오른쪽 텍스트로 나란히 두던 히어로를 사진이 위, 헤드라인이
           아래로 오는 세로 배치로 바꾸고(사진을 훨씬 크게 쓸 수 있다),
          좁은 세로 사이드바였던 부기사 3건을 히어로 아래 가로 3열로
           내렸다 — 컬럼 폭이 다른 두 블록이 나란히 있어 높이가 안 맞던
           문제도 이걸로 자연히 해소된다(전부 한 칼럼 폭 기준으로 쌓이므로).
           부기사에도 작은 썸네일을 붙여 3열이 허전해 보이지 않게 했다. */
        /* ── 서울경제 1면 구성(시안 B-2) ── */
        .sp-page { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; }

        @media (min-width: 900px) {
          .sp-page { grid-template-columns: minmax(0, 2.15fr) minmax(0, 1fr); gap: 0; }
          .sp-side { margin-left: clamp(20px, 2.4vw, 28px); padding-left: clamp(20px, 2.4vw, 28px); border-left: 1px solid ${PAPER.hair}; }
        }
        .sp-page a { text-decoration: none; color: inherit; }
        .sp-lead-h { display: block; font-weight: 900; font-size: clamp(28px, 3.7vw, 44px); line-height: 1.22; letter-spacing: -.04em; color: ${PAPER.ink}; word-break: keep-all; text-wrap: balance;
          padding-bottom: clamp(12px, 1.4vw, 16px); border-bottom: 1px solid ${PAPER.rule}; transition: color .18s ease; }
        .sp-lead-h:hover { color: ${PAPER.accent}; }
        .sp-lead-row { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; padding: 16px 0 18px; border-bottom: 1px solid ${PAPER.hair}; }
        @media (min-width: 640px) { .sp-lead-row { grid-template-columns: minmax(0, 1fr) minmax(0, 2.1fr); gap: 20px; } .sp-lead-row.no-photo { grid-template-columns: minmax(0, 1fr); } }
        .sp-deck-col { display: flex; flex-direction: column; gap: 12px; }
        /* 칸 높이에 맞춰 본문 채우기(2026-12-21) — 넓은 화면: 본문은 자기 크기를 주장하지 않고(contain: size) 남은 높이를 채운 뒤 아래를 흐리게.
           톱은 사진 높이, 둘째·셋째는 두 칸 중 긴 쪽에 맞춰 바닥선이 맞는다. 좁은 화면: 8줄까지만. */
        .sp-fill { overflow: hidden; max-height: calc(1.62em * 8); }
        /* 넘칠 때만: 온전한 줄까지(--fill-h)만 보이고 마지막 한 줄 반을 흐리게. 그 아래는 잘라 낸다. */
        .sp-fill[data-more='1'] { -webkit-mask-image: linear-gradient(#000 calc(var(--fill-h, 100%) - 2.2em), transparent var(--fill-h, 100%)); mask-image: linear-gradient(#000 calc(var(--fill-h, 100%) - 2.2em), transparent var(--fill-h, 100%)); }
        .sp-cont { display: block; margin-top: -8px; text-align: right; font-size: 11px; font-weight: 700; letter-spacing: .04em; color: ${PAPER.meta}; }
        a:hover .sp-cont, a:focus-visible .sp-cont { color: ${PAPER.accent}; }
        /* 외톨이 단어 방지 — 문단 마지막 줄에 한두 글자만 남지 않게 줄바꿈을 고르게 */
        .sp-p { text-wrap: pretty; }
        @media (min-width: 640px) {
          .sp-fill { contain: size; flex: 1 1 0; max-height: none; min-height: calc(1.62em * 6); }
          .sp-second .sp-fill { min-height: calc(1.62em * 7); }
        }
        .sp-deck-box { align-self: flex-start; padding: 3px 10px 2px; background: ${PAPER.ink}; font-size: 12.5px; font-weight: 800; letter-spacing: .04em; color: ${PAPER.bg}; }
        .sp-deck-lines { display: flex; flex-direction: column; gap: 6px; }
        .sp-deck-line { display: block; position: relative; padding-left: 1.05em; font-size: 15.5px; font-weight: 700; line-height: 1.55; letter-spacing: -.035em; color: ${PAPER.ink}; word-break: keep-all; }
        .sp-deck-line::before { content: '■'; position: absolute; left: 0; top: .12em; font-size: .62em; }
        .sp-second-line { padding-left: 0 !important; }
        .sp-second-line::before { content: none; }
        /* 망점 인쇄 사진(약하게) — 갈색 단색 + 3px 점무늬. 기사에 마우스를 올리면 원래 색으로 돌아온다. */
        .sp-ht img { filter: grayscale(var(--pt-gray)) sepia(var(--pt-sepia)) contrast(var(--pt-contrast)); transition: filter .35s ease, transform .5s cubic-bezier(.22,.8,.22,1); }
        .sp-ht::after { content: ''; position: absolute; inset: 0; pointer-events: none; mix-blend-mode: multiply; opacity: var(--pt-dot); transition: opacity .35s ease;
          background-image: radial-gradient(circle at center, rgba(40,30,18,.9) .55px, transparent 1.15px); background-size: 3px 3px; }
        a:hover .sp-ht img, a:focus-visible .sp-ht img { filter: none; }
        a:hover .sp-ht::after, a:focus-visible .sp-ht::after { opacity: 0; }
        @media (prefers-reduced-motion: reduce) { .sp-ht img, .sp-ht::after { transition: none; } }
        /* 잉크 번짐 — 본문 글자 가장자리를 아주 살짝 */
        .sp-body { text-shadow: 0 0 .35px rgba(28,26,23,var(--pt-ink)); }
        /* 종이 결 — 지면 전체 위에 곱하기로 얹는 오버레이(글자 위에도 살짝 묻어 인쇄물처럼). */
        .lz-paper { position: relative; }
        .lz-paper::after { content: ''; position: absolute; inset: 0; pointer-events: none; mix-blend-mode: multiply; opacity: var(--pt-grain); background-image: ${PAPER_GRAIN}; }
        /* 신문 본문 — 명조, 양끝 맞춤, 문단 첫 줄 들여쓰기. 2단 본문은 단 사이 가는 괘선.
           word-break: keep-all — break-all이면 "4.0%"가 "4. / 0%"로, 단어가 음절 중간에서 끊겼다(2026-12-20). 긴 영문·URL만 overflow-wrap으로 넘긴다. */
        .sp-body { display: block; font-family: 'Noto Serif KR', serif; font-size: 13.5px; line-height: 1.72; letter-spacing: -.02em; color: #2e2a24; text-align: start; word-break: keep-all; overflow-wrap: break-word; line-break: strict; }
        .sp-p { display: block; text-indent: .7em; }
        .sp-p + .sp-p { margin-top: 2px; }
        .sp-body-2col { margin-top: 12px; }
        @media (min-width: 640px) { .sp-body-2col { column-count: 2; column-gap: 22px; column-rule: 1px solid ${PAPER.hair}; } .sp-body-2col .sp-p { break-inside: avoid-column; } }
        .sp-byline { display: block; font-size: 11.5px; font-weight: 500; letter-spacing: .02em; color: ${PAPER.meta}; }
        .sp-more { align-self: flex-start; font-size: 12.5px; font-weight: 700; color: ${PAPER.ink}; border-bottom: 1px solid ${PAPER.ink}; }
        .sp-deck-col:hover .sp-more { color: ${PAPER.accent}; border-color: ${PAPER.accent}; }
        .sp-photo { display: block; }
        .sp-photo-img { display: block; position: relative; width: 100%; aspect-ratio: 3 / 2; overflow: hidden; background: ${PAPER.photoBg}; }
        .sp-seconds { display: grid; grid-template-columns: minmax(0, 1fr); padding-top: 4px; }
        @media (min-width: 640px) {
          .sp-seconds { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: clamp(28px, 3vw, 40px); }
          .sp-second + .sp-second { position: relative; }
          .sp-second + .sp-second::before { content: ''; position: absolute; top: 16px; bottom: 0; left: calc(clamp(28px, 3vw, 40px) / -2); border-left: 1px solid ${PAPER.hair}; }
        }
        @media (max-width: 639px) { .sp-second + .sp-second { border-top: 1px solid ${PAPER.rule}; } }
        .sp-second { display: flex; flex-direction: column; gap: 10px; padding: 16px 0 6px; }
        .sp-second-h { display: block; font-weight: 900; font-size: clamp(19px, 1.8vw, 22px); line-height: 1.34; letter-spacing: -.045em; color: ${PAPER.ink}; word-break: keep-all; text-wrap: balance; transition: color .18s ease; }
        .sp-second:hover .sp-second-h { color: ${PAPER.accent}; }
        .sp-second-img { display: block; position: relative; width: 100%; aspect-ratio: 16 / 10; overflow: hidden; background: ${PAPER.photoBg}; }
        .sp-second-line { font-size: 13.5px !important; font-weight: 600 !important; color: ${PAPER.inkSoft} !important; display: -webkit-box !important; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        /* 오른쪽 단은 세로 flex — 아래 타임머신 상자가 남는 높이를 채워 왼쪽 단과 바닥선을 맞춘다. */
        .sp-side { display: flex; flex-direction: column; }
        .sp-side-top { display: flex; flex-direction: column; gap: 12px; padding-bottom: 16px; }
        .sp-side-h { display: block; text-align: center; font-weight: 900; font-size: clamp(20px, 1.9vw, 25px); line-height: 1.36; letter-spacing: -.04em; color: ${PAPER.ink}; word-break: keep-all; text-wrap: balance; transition: color .18s ease; }
        .sp-side-top:hover .sp-side-h { color: ${PAPER.accent}; }
        .sp-side-img { display: block; position: relative; width: 100%; aspect-ratio: 3 / 2; overflow: hidden; background: ${PAPER.photoBg}; }
        .sp-side-deck { font-size: 14px; font-weight: 700; line-height: 1.6; letter-spacing: -.03em; color: ${PAPER.ink}; word-break: keep-all; padding-left: 10px; border-left: 2px solid ${PAPER.rule}; }
        /* 1면 톱기사 조판 */
        .lz-top-meta { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
        .lz-top-sec { font-size: 12px; font-weight: 800; letter-spacing: .06em; color: ${PAPER.accent}; padding-right: 8px; border-right: 1px solid ${PAPER.hair}; }
        .lz-top-date { font-size: 12.5px; font-weight: 500; letter-spacing: .02em; color: ${PAPER.meta}; }
        .lz-top-h { display: block; font-family: 'Noto Serif KR', serif; font-weight: 900; font-size: clamp(27px, 4vw, 44px); line-height: 1.2; letter-spacing: -.04em;
          color: ${PAPER.ink}; word-break: keep-all; text-wrap: balance; margin-bottom: clamp(14px, 1.8vw, 20px); }
        .lz-top-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
        @media (min-width: 760px) {
          .lz-top-grid { grid-template-columns: minmax(0, 1.85fr) minmax(0, 1fr); gap: 0; }
          .lz-top-side { padding-left: clamp(18px, 2.4vw, 28px); margin-left: clamp(18px, 2.4vw, 28px); border-left: 1px solid ${PAPER.hair}; }
          .lz-top-grid.no-photo { grid-template-columns: minmax(0, 1fr); }
          .lz-top-grid.no-photo .lz-top-side { border-left: none; margin-left: 0; padding-left: 0; }
        }
        .lz-top-photo { display: block; position: relative; width: 100%; aspect-ratio: 16 / 10; overflow: hidden; background: ${PAPER.photoBg}; }
        .lz-top-side { display: flex; flex-direction: column; justify-content: space-between; gap: 16px; padding-bottom: 6px; }
        /* 부제 — 한국 신문 1면의 왼쪽 굵은 세로줄 부제 */
        .lz-top-deck { display: block; padding-left: 12px; border-left: 4px solid ${PAPER.rule}; font-family: 'Noto Serif KR', serif; font-size: clamp(15px, 1.5vw, 17px); font-weight: 700;
          line-height: 1.6; letter-spacing: -.02em; color: ${PAPER.inkSoft}; word-break: keep-all; }
        .lz-top-more { align-self: flex-start; font-size: 13px; font-weight: 700; color: ${PAPER.ink}; border-bottom: 1px solid ${PAPER.ink}; padding-bottom: 1px; }
        .lz-issue:hover .lz-top-more { color: ${PAPER.accent}; border-color: ${PAPER.accent}; }
        .lz-minor-col { display: grid; grid-template-columns: minmax(0, 1fr); }
        @media (min-width: 640px) {
          .lz-minor-col { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        }
        .lz-minor { display: block; padding: 0 clamp(14px, 2vw, 20px) 8px; text-decoration: none;
          border-bottom: 1px solid ${PAPER.hair}; transition: background .15s ease; }
        .lz-minor:last-child { border-bottom: none; }
        @media (max-width: 639px) { .lz-minor { padding-left: 0 !important; padding-right: 0 !important; } }
        @media (min-width: 640px) {
          .lz-minor { border-bottom: none; border-right: none; }
          /* 신문 단 구분 — 세 단의 폭을 같게 두고(column-gap), 단 사이 가운데에 세로 가는 괘선을 긋는다. */
          .lz-minor-col { column-gap: clamp(28px, 3.6vw, 44px); }
          .lz-minor { position: relative; padding-left: 0 !important; padding-right: 0 !important; }
          .lz-minor + .lz-minor::before { content: ''; position: absolute; top: 0; bottom: 8px; left: calc(clamp(28px, 3.6vw, 44px) / -2); border-left: 1px solid ${PAPER.hair}; }
        }
        .lz-minor:hover { background: transparent; }
        .lz-minor:hover .lz-minor-thumb-img { transform: scale(1.05); }
        .lz-minor:hover .lz-minor-h { color: ${PAPER.accent}; }
        .lz-minor-h { transition: color .18s ease; }
        .lz-minor:hover .lz-minor-thumb-img { transform: scale(1.045); }
        .lz-minor:focus-visible { outline: 2px solid ${PAPER.accent}; outline-offset: -2px; }

        /* 헤더 타이포(2026-10-04) — 머리글은 작게, 한 줄 카피는 세리프로 크고 차분하게. */
        .lz-kick { margin: 0; font-size: 14px; font-weight: 700; letter-spacing: .01em; color: ${PAPER.ink}; }
        .lz-date { font-size: 12.5px; font-weight: 600; color: #b7b2a6; }
        .lz-lead { margin: 0; font-family: 'Noto Serif KR', serif; font-size: clamp(21px, 4.6vw, 26px); font-weight: 700; line-height: 1.4; letter-spacing: -0.025em;
          color: #1f2937; word-break: keep-all; text-wrap: balance; animation: lz-lead-in .6s cubic-bezier(.22,.8,.22,1) both; }
        .lz-mark { position: relative; display: inline-block; white-space: nowrap; }
        .lz-mark-line { position: absolute; left: -2px; bottom: -5px; width: calc(100% + 4px); height: 9px; overflow: visible; }
        .lz-mark-line path { stroke-dasharray: 1; stroke-dashoffset: 1; animation: lz-mark-draw .8s cubic-bezier(.22,.8,.22,1) .45s forwards; }
        .lz-intro { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 14px 24px; }
        .lz-head { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
        .lz-intro-text { min-width: 0; }
        .lz-sub { margin: 0; font-size: clamp(14px, 3.4vw, 15.5px); font-weight: 600; line-height: 1.6; color: #4b5563; word-break: keep-all; text-wrap: balance; animation: lz-lead-in .6s cubic-bezier(.22,.8,.22,1) .08s both; }
        @keyframes lz-lead-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        @keyframes lz-mark-draw { to { stroke-dashoffset: 0; } }
        .lz-find { display: inline-block; margin-top: 8px; font-size: 13.5px; font-weight: 500; color: #3d70de; text-decoration: none; border-bottom: 1px solid rgba(61,112,222,.3); padding-bottom: 1px; word-break: keep-all; transition: color .15s ease, border-color .15s ease; }
        .lz-find:hover { color: #3260c8; border-color: #3260c8; }
        @media (prefers-reduced-motion: reduce) { .lz-lead, .lz-sub { animation: none; } .lz-mark-line path { animation: none; stroke-dashoffset: 0; } }

        /* 지면 위 소개 영역 톤 정리(2026-12-16) — 노란 물결 밑줄을 걷어내고 지면과 같은 먹색·회색 선으로. 형식 칩 4개와 안내 팝업은 2026-12-16 제거. */
        .lz-lead { color: #111; }
        .lz-mark-line { display: none; }
        .lz-sub { color: #444; font-weight: 500; }
        .lz-find { color: #111; font-weight: 600; border-bottom-color: #999; }
        .lz-find:hover { color: #111; border-bottom-color: #111; }
        .lz-issue .lz-h { transition: color .18s ease; }
        .lz-issue:hover .lz-h { color: ${PAPER.accent}; }
        .lz-issue [data-hero-img] img { transition: transform .5s cubic-bezier(.22,.8,.22,1); }
        .lz-issue:hover [data-hero-img] img { transform: scale(1.03); }
        ${LOOKS[look].css?.(PAPER) ?? ''}
        @media screen and (max-width: 899px) {
          .lz-home .lz-np { display:none; }
          .lz-home .lz-mast { padding:1px 0; gap:4px; }
          .lz-home .lz-mast > :last-child { gap:0 !important; }
          .lz-home .lz-kick { font-size:clamp(12px, 3.75vw, 15px); letter-spacing:-.035em; }
          .lz-home .lz-mast-link { display:inline-flex; align-items:center; min-height:44px; margin-left:2px; font-size:13px; }
          .lz-home .lz-tabbar { margin-bottom:16px; }
          .lz-home .lz-tab { min-height:44px; align-items:center; padding:0 12px; }
          .lz-home .lz-tab-name { font-size:15px; }
          .lz-home .sp-lead-h { min-height:44px; overflow-wrap:anywhere; }
          .lz-home .sp-photo .lv-slip { padding:2px 4px; }
          .lz-home .sp-photo .lv-words { border:0; padding:0; }
          .lz-home .sp-photo .lv-words > span { width:44px; height:44px; color:#fff; }
        }
        @media screen and (max-width: 639px) {
          .lz-home .lz-paper {
            margin-inline:calc(-1 * var(--feed-gutter));
            padding:16px var(--feed-gutter) 24px !important;
            border-inline:0 !important; box-shadow:none !important;
          }
          .lz-home .sp-lead-h { font-size:clamp(23px, 6.5vw, 28px); line-height:1.36; letter-spacing:-.04em; }
          .lz-home .sp-lead-row { reading-flow:grid-rows; }
          .lz-home .sp-photo { grid-row:1; }
          .lz-home .sp-photo-img { aspect-ratio:16 / 9; }
          .lz-home .sp-body { font-size:15px; }
          .lz-home .sp-byline, .lz-home .sp-photo-cap { font-size:13px; }
        }
      `;
}

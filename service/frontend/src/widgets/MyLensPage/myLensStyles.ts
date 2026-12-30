import { MY_LENS_ENGAGEMENT_CSS } from './myLensEngagementStyles';
import { MY_LENS_DRAWER_CSS } from './myLensDrawerStyles';
import { MY_LENS_NEWS_CSS } from './myLensNewsStyles';
export const MY_LENS_CSS = `
.ml-page{--ml-blue:#2f5fcf;--ml-ink:#111827;--ml-muted:#647084;--ml-border:#e5e9f0;--ml-soft:#f5f7fa;color-scheme:only light;color:var(--ml-ink);max-width:1120px;margin:0 auto;background:#fff;padding:48px 0 0;font-family:inherit;font-size:14px;line-height:1.6}
.ml-page *{box-sizing:border-box}.ml-page h1,.ml-page h2,.ml-page h3,.ml-page p{margin:0}.ml-page button,.ml-page select{font:inherit}.ml-page button,.ml-page a,.ml-page select,.ml-page input{touch-action:manipulation}.ml-page button{cursor:pointer}.ml-page button:disabled{cursor:wait;opacity:.6}.ml-page a{text-decoration:none}.ml-page button:focus-visible,.ml-page a:focus-visible,.ml-page select:focus-visible{outline:2px solid var(--ml-blue,#2f5fcf);outline-offset:4px}.ml-page svg{flex-shrink:0}.ml-page h2{font-size:20px;font-weight:700;letter-spacing:-.6px}.ml-helper{color:var(--ml-muted,#647084);font-size:13px;line-height:1.8}.ml-intro{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-bottom:25px}.ml-greeting{color:var(--ml-muted);font-size:13px;margin-bottom:9px!important}.ml-page h1{display:flex;align-items:baseline;gap:5px;font-size:40px;font-weight:750;letter-spacing:-1.7px;line-height:1.35}.ml-title-dot{display:block;width:7px;height:7px;border-radius:50%;background:var(--ml-blue)}.ml-intro-copy{font-size:16px;color:var(--ml-muted);margin-top:12px!important;word-break:keep-all}
.ml-page-nav{display:flex;align-items:center;gap:28px;border-bottom:1px solid var(--ml-border);margin-bottom:36px}.ml-page-nav a{display:flex;align-items:center;justify-content:center;gap:6px;min-width:64px;min-height:56px;padding:12px;font-size:18px;font-weight:600;line-height:1.5;color:var(--ml-muted);white-space:nowrap;border-bottom:3px solid transparent;margin-bottom:-1px}.ml-page-nav .ml-nav-current{color:var(--ml-blue);font-weight:700;border-bottom-color:var(--ml-blue)}.ml-page-nav a span{color:var(--ml-blue);font-size:12px}.ml-layout{display:grid;grid-template-columns:minmax(0,1fr) 270px;gap:48px}.ml-main{min-width:0}.ml-main>section{scroll-margin-top:calc(110px + var(--hdr-mast, 0px))}.ml-section-title{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:22px}.ml-section-title .ml-helper{margin-top:5px}.ml-section-title>svg{color:#8a95a6}.ml-recommend-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 24px}.ml-letter{position:relative;min-width:0;padding:20px 0 12px}.ml-featured{grid-column:1/-1;background:#f0f4fc;border-radius:12px;padding:22px 26px 24px;margin-bottom:6px}.ml-letter-top{display:flex;align-items:center;justify-content:space-between;gap:10px;color:var(--ml-blue);font-size:12px;font-weight:600;margin-bottom:12px}.ml-bookmark{display:grid;place-items:center;background:none;border:0;width:36px;height:36px;color:#647084;border-radius:5px;margin:-8px -8px -8px 0}.ml-bookmark[aria-pressed=true]{color:var(--ml-blue)}.ml-bookmark:hover{color:var(--ml-blue)}.ml-letter-link{display:block;color:var(--ml-ink)}.ml-letter-link h3{font-size:18px;line-height:1.65;letter-spacing:-.6px;font-weight:700;word-break:keep-all}.ml-letter-link:hover h3{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}.ml-featured .ml-letter-link h3{font-size:28px;line-height:1.5;letter-spacing:-1px;max-width:26ch}.ml-deck{font-size:13px;color:var(--ml-muted);line-height:1.85;margin-top:9px!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:keep-all}.ml-featured .ml-deck{font-size:14px;max-width:60ch;margin-top:14px!important}.ml-reason{font-size:12px;color:var(--ml-blue);margin-top:15px!important;word-break:keep-all}.ml-letter-foot{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px 14px;color:#556277;font-size:12px;margin-top:15px}.ml-letter-foot>span{display:flex;gap:5px;align-items:center}.ml-dim{color:var(--ml-muted)}.ml-read-link{display:inline-flex;align-items:center;gap:13px;color:var(--ml-blue);font-size:13px;font-weight:650;margin-top:22px}.ml-saved{margin-top:40px;padding-top:30px;border-top:1px solid var(--ml-border)}.ml-heading-count{color:var(--ml-blue);font-size:16px;font-weight:500;margin-left:4px}.ml-saved-list .ml-letter{border-bottom:1px solid #edf0f4;padding:18px 0}.ml-saved-list .ml-letter:first-child{padding-top:10px}.ml-saved-list .ml-letter-top{margin-bottom:7px}.ml-saved-list .ml-deck{display:none}.ml-more{display:block;width:100%;padding:12px;border:1px solid var(--ml-border);background:#fff;border-radius:6px;margin-top:16px;color:var(--ml-muted);font-size:13px!important}.ml-storage-note{font-size:12px!important;color:var(--ml-muted,#647084);line-height:1.8;margin-top:16px!important}.ml-saved-empty,.ml-empty{text-align:center;padding:34px 20px;background:#f8f9fb;border-radius:8px}.ml-saved-empty>svg,.ml-empty>svg{margin:0 auto 14px;color:#8e9bb1}.ml-saved-empty h3,.ml-empty h3{font-size:16px;font-weight:650}.ml-saved-empty p,.ml-empty p{font-size:13px;color:var(--ml-muted);margin:8px 0 16px;word-break:keep-all}.ml-loading{padding:50px 16px;text-align:center;background:var(--ml-soft);border-radius:10px;color:var(--ml-muted);font-size:13px}.ml-text-link{display:inline-flex;align-items:center;gap:5px;color:var(--ml-blue,#2f5fcf);font-size:13px;background:none;border:0;padding:0;text-align:left}.ml-text-link:hover{text-decoration:underline;text-underline-offset:3px}.ml-button{display:inline-flex;align-items:center;justify-content:center;padding:10px 17px;min-height:42px;background:var(--ml-blue,#2f5fcf);color:white;border:1px solid transparent;border-radius:6px;font-size:13px;font-weight:600;cursor:pointer}.ml-button-quiet{color:#465268;background:white;border-color:var(--ml-border,#e5e9f0)}
.ml-rail{display:flex;flex-direction:column;gap:30px;min-width:0}.ml-rail h2{font-size:16px;letter-spacing:-.4px}.ml-archive{border:1px solid var(--ml-border);border-radius:10px;padding:23px}.ml-archive .ml-section-title{margin-bottom:19px;gap:8px}.ml-archive .ml-section-title>svg{color:#b18a40}.ml-archive blockquote{font-size:16px;line-height:1.95;font-weight:500;letter-spacing:-.3px;margin:0 0 15px;word-break:keep-all;white-space:pre-line}.ml-archive .ml-helper{font-size:12px;margin-bottom:13px}.ml-archive-link{display:flex;justify-content:space-between;align-items:center;padding-top:15px;border-top:1px solid var(--ml-border);margin-top:20px;font-size:12px;color:var(--ml-muted)}.ml-editor-list{display:grid;gap:18px;margin-bottom:22px}.ml-editor{display:flex;align-items:center;gap:11px;color:var(--ml-ink)}.ml-editor>img{border-radius:50%;background:var(--ml-soft);width:38px;height:38px;object-fit:cover}.ml-editor>span{flex:1;min-width:0}.ml-editor strong{font-size:13px;font-weight:650}.ml-editor small{display:block;color:var(--ml-muted);font-size:12px;line-height:1.5;margin-top:2px}.ml-editor>svg{color:#8e9bb1}.ml-editors .ml-helper{margin-bottom:18px}.ml-footer{display:flex;align-items:center;gap:16px;margin-top:56px;border-top:1px solid var(--ml-border);padding:24px 0 36px;color:var(--ml-muted);font-size:12px}.ml-footer>span{color:var(--ml-ink);font-weight:750;letter-spacing:-.4px}
@media(max-width:1000px){.ml-layout{grid-template-columns:minmax(0,1fr) 240px;gap:30px}.ml-featured .ml-letter-link h3{font-size:24px}.ml-archive{padding:20px}.ml-recommend-grid{gap:0 18px}}
@media(max-width:760px){.ml-page{padding-top:30px}.ml-page h1{font-size:32px}.ml-intro{align-items:flex-start;gap:14px}.ml-intro-copy{font-size:14px}.ml-layout{display:flex;flex-direction:column;gap:32px}.ml-page-nav{gap:24px;margin-bottom:26px}.ml-page h2{font-size:18px}.ml-section-title{gap:12px;margin-bottom:18px}.ml-section-title .ml-helper{font-size:12px}.ml-featured{padding:21px}.ml-featured .ml-letter-link h3{font-size:24px}.ml-main{width:100%}.ml-rail{gap:28px}.ml-archive blockquote{max-width:48ch}.ml-footer{flex-wrap:wrap;gap:8px 14px;margin-top:36px}.ml-footer p{width:100%;order:3}}
@media(max-width:420px){.ml-intro{flex-direction:column;gap:18px}.ml-page-nav{gap:19px}.ml-page-nav a{font-size:16px}.ml-section-title{align-items:flex-start}.ml-page h2{font-size:18px}.ml-recommend-grid{display:block}.ml-featured .ml-letter-link h3{font-size:24px}.ml-recommend-grid>.ml-letter:not(.ml-featured){border-bottom:1px solid #edf0f4}.ml-recommend-grid>.ml-letter:last-child{border-bottom:0}}
@media(pointer:coarse){.ml-page button,.ml-page select{min-height:44px}.ml-page select{font-size:16px}.ml-bookmark{width:44px;height:44px}}
.ml-browser-import{padding:22px 0;margin-bottom:28px;border-bottom:1px solid var(--ml-border)}.ml-browser-import h3{font-size:16px;margin:0 0 8px;font-weight:600}.ml-browser-import>.ml-text-link{margin-top:12px}.ml-browser-import fieldset{border:0;padding:0;margin:18px 0;min-width:0}.ml-browser-import legend{font-size:12px;color:var(--ml-muted);margin-bottom:10px}.ml-import-choices{display:grid;gap:10px;max-height:260px;overflow:auto}.ml-import-choices label{display:flex;gap:10px;align-items:flex-start;min-height:30px;font-size:13px;line-height:1.7;overflow-wrap:anywhere}.ml-import-choices input{accent-color:var(--ml-blue);margin-top:4px;flex:none}.ml-browser-import button:disabled{opacity:.5;cursor:default}@media(max-width:760px){.ml-browser-import .ml-button{max-width:100%;white-space:normal;line-height:1.7}}
${MY_LENS_ENGAGEMENT_CSS}
${MY_LENS_NEWS_CSS}
${MY_LENS_DRAWER_CSS}
.ml-today .ml-recommend-grid{gap:24px}
.ml-today .ml-letter{display:flex;flex-direction:column;padding:0 0 20px;border-bottom:1px solid var(--ml-border)}
.ml-today .ml-featured{padding:20px 24px;margin:0;border:1px solid #e8edf7;border-radius:10px;background:#f5f7fc}
.ml-today .ml-letter-top{margin-bottom:12px;font-size:13px}
.ml-today .ml-letter-meta time{color:var(--ml-muted);font-size:12px;font-weight:400}
.ml-today .ml-bookmark{flex:none;width:44px;height:44px;margin:-6px -8px -6px 0}
.ml-today .ml-letter-link h3{font-family:'Noto Serif KR',serif;font-size:20px;line-height:1.55;letter-spacing:-.015em;overflow-wrap:anywhere}
.ml-today .ml-featured .ml-letter-link h3{font-size:26px;max-width:none;text-wrap:pretty}
.ml-today .ml-deck{font-size:14px;line-height:1.7;max-width:none;margin-top:12px!important;overflow-wrap:anywhere}
.ml-today .ml-letter-authors{margin-top:auto;padding-top:12px;padding-bottom:10px}
.ml-letter-actions{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 16px;margin-top:auto;padding-top:12px;border-top:1px solid var(--ml-border)}
.ml-letter-reason{flex:1;min-width:0;font-size:12px;line-height:1.7;color:var(--ml-muted);word-break:keep-all;overflow-wrap:anywhere}
.ml-letter-actions .ml-read-link{min-height:36px;flex:none;gap:7px;margin:0}
.ml-today .ml-letter:not(.ml-featured) .ml-letter-actions{margin-top:0;border-top:0;padding-top:4px}
.ml-saved .ml-section-title{align-items:flex-start;flex-wrap:wrap;gap:12px 20px}
.ml-saved .ml-section-title>.ml-text-link{min-height:32px}
@media(max-width:1000px){.ml-today .ml-recommend-grid{display:grid;grid-template-columns:minmax(0,1fr)}}
@media(max-width:760px){.ml-today .ml-recommend-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:22px}.ml-today .ml-featured{padding:18px}.ml-today .ml-featured .ml-letter-link h3{font-size:23px}.ml-today .ml-letter-authors{padding-bottom:8px}.ml-today .ml-letter:not(.ml-featured){padding-bottom:20px}}
/* 보조 컨트롤의 공통 어두워짐과 링크의 전체 흐림을 줄인다. 선택 상태·포커스·주요 CTA는 유지한다. */
.ml-page button:not(.ml-button):hover,.ml-page .ml-button-quiet:hover{filter:none}
.ml-page a[href]:hover{opacity:1}

/* 2026-12-21 리디자인 — 종이 바탕·먹색 글자·바랜 금색 강조 하나(타임머신과 같은 톤). 상자 대신 여백과 헤어라인으로 나눈다. */
.sky-shell:has(.ml-page){background:#f7f4ee!important}
.sky-shell:has(.ml-page) .sky{display:none}
html[data-sky] .sky-panel:has(.ml-page){background:transparent;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;border-radius:0}
.ml-page{--ml-blue:#9a6b35;--ml-gold:#9a6b35;--ml-ink:#1d1a17;--ml-muted:#746a5e;--ml-border:#e4dccd;--ml-card:#fffdf8;background:transparent;padding-top:40px}
.ml-page{--ml-soft:#f0eadf}
.ml-intro{margin-bottom:28px}
.ml-page .ml-greeting{font:600 12px ui-monospace,'SF Mono',Menlo,monospace;letter-spacing:.08em;color:var(--ml-gold);margin-bottom:10px}
.ml-page .ml-intro h1{font:800 clamp(26px,3vw,36px)/1.35 'Noto Serif KR',serif;letter-spacing:-.03em;max-width:780px;word-break:keep-all}
.ml-title-dot{background:var(--ml-gold)!important}
.ml-page-nav{border-color:var(--ml-border);gap:22px;margin-bottom:28px}
.ml-page-nav a{font-size:16px;min-height:48px;color:var(--ml-muted)}
.ml-page-nav .ml-nav-current{color:var(--ml-ink);border-bottom-color:var(--ml-ink)}
.ml-page h2{font-family:'Noto Serif KR',serif;letter-spacing:-.02em}
.ml-page .ml-helper{color:var(--ml-muted)}
.ml-page .ml-text-link,.ml-page .ml-archive-link{color:var(--ml-gold)}
.ml-today .ml-featured{background:var(--ml-card);border:1px solid var(--ml-border);border-radius:12px;padding:24px 26px;box-shadow:0 18px 40px -30px #3a281640}
.ml-today .ml-letter-meta span,.ml-news-meta span{color:var(--ml-gold)}
.ml-page .ml-read-link{color:var(--ml-ink)}
.ml-today+.ml-personal-news{margin-top:40px;padding-top:32px;border-top:1px solid var(--ml-border)}
.ml-personal-news+.ml-saved{margin-top:40px;padding-top:32px;border-top:1px solid var(--ml-border)}
.ml-news-item{border-color:var(--ml-border)!important}
.ml-news-reasons{opacity:.75}
.ml-news-reason-label{color:var(--ml-muted)!important}
.ml-page .ml-button{background:var(--ml-ink);color:#f7f4ee}
.ml-page .ml-button-quiet{background:transparent;color:var(--ml-ink);box-shadow:0 0 0 1px var(--ml-border)}
.ml-rail{gap:18px}
.ml-archive{background:var(--ml-card);border-color:var(--ml-border);border-radius:12px}
.ml-archive .ml-section-title>svg{color:var(--ml-gold)}
.ml-archive blockquote{font-family:'Noto Serif KR',serif;color:var(--ml-ink)}
.ml-vault{position:relative;display:flex;flex-direction:column;gap:4px;padding:18px 20px;border-radius:12px;background:#14161c;color:#f1e9dc!important;overflow:hidden}
.ml-vault::before{content:'';position:absolute;right:-30px;bottom:-40px;width:120px;height:150px;background:#fbf6ea;transform:rotate(-12deg);box-shadow:-10px 0 0 #e3c29633;opacity:.12;border-radius:2px}
.ml-vault-kicker{font:600 11.5px ui-monospace,'SF Mono',Menlo,monospace;letter-spacing:.08em;color:#e3c296}
.ml-vault strong{font:700 16px/1.45 'Noto Serif KR',serif}
.ml-vault-sub{font-size:12.5px;color:#f1e9dc99}
.ml-vault-arrow{position:absolute;top:16px;right:16px;color:#e3c296;transition:transform .3s}
.ml-vault:hover .ml-vault-arrow{transform:translate(2px,-2px)}
.ml-editors{padding-top:18px;border-top:1px solid var(--ml-border)}
.ml-editors .ml-heading-count{color:var(--ml-gold)}
.ml-footer{border-color:var(--ml-border)}
.ml-footer span{color:var(--ml-gold)}

/* 홈 2단 — 오늘 읽을 것 · 스크랩북 · 에디터 한 줄 */
.ml-layout-single{display:block!important}
.ml-page{max-width:1080px}
.ml2-head{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px 14px;margin-bottom:22px}
.ml2-kicker{flex-basis:100%;font:600 11.5px ui-monospace,'SF Mono',Menlo,monospace;letter-spacing:.12em;color:var(--ml-gold)}
.ml-page .ml2-head h2{font:800 clamp(24px,2.4vw,30px)/1.3 'Noto Serif KR',serif;letter-spacing:-.03em}
.ml2-all{margin-left:auto}
.ml-page .ml2-sub{margin:0 0 12px;font:700 13px/1.4 inherit;font-family:inherit;color:var(--ml-muted);letter-spacing:0}
.ml2-today{margin-bottom:64px}
.ml2-today-grid{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:40px;align-items:start}
.ml2-lead .ml-featured,.ml2-lead .ml-letter{margin:0;padding:28px 30px 22px;background:#fffdf8;border:0;border-top:3px double var(--ml-ink);border-radius:0;box-shadow:0 1px 0 #00000008,0 22px 40px -30px #3a281650}
.ml2-lead .ml-letter-link h3{font:800 clamp(22px,2.2vw,28px)/1.42 'Noto Serif KR',serif!important;letter-spacing:-.025em}
.ml2-lead .ml-deck{margin-top:12px!important;font-size:14.5px;line-height:1.8;color:#4a4038}
.ml2-lead .ml-letter-actions{border-top:1px solid var(--ml-border);margin-top:16px;padding-top:12px}
.ml2-lead .ml-letter-reason{font-size:12px}
.ml2-more{margin:14px 0 0;padding:0;list-style:none}
.ml2-more li{display:flex;align-items:center;gap:12px;padding:12px 2px;border-bottom:1px solid var(--ml-border)}
.ml2-more a{flex:1;min-width:0;font:700 15px/1.5 'Noto Serif KR',serif;color:var(--ml-ink);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.ml2-more a:hover{color:var(--ml-gold)}
.ml-page .ml2-mark{flex:none;padding:3px 10px;border:1px solid var(--ml-border);border-radius:999px;background:none;font-size:12px;color:var(--ml-muted)}
.ml-page .ml2-mark[aria-pressed='true']{border-color:var(--ml-gold);color:var(--ml-gold)}
.ml2-empty{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:28px;border:1px dashed var(--ml-border);color:var(--ml-muted)}
.ml2-news-list{margin:0;padding:0;list-style:none;border-top:1px solid var(--ml-ink)}
.ml2-news-list li{border-bottom:1px solid var(--ml-border)}
.ml2-news-list a{display:flex;gap:14px;padding:14px 2px;color:var(--ml-ink)}
.ml2-num{flex:none;padding-top:2px;font:500 12px ui-monospace,'SF Mono',Menlo,monospace;color:var(--ml-muted)}
.ml2-news-body{display:flex;flex-direction:column;gap:4px;min-width:0}
.ml2-cat{font-size:11.5px;font-weight:700;color:var(--ml-gold)}
.ml2-news-title{font-size:15px;font-weight:600;line-height:1.55;word-break:keep-all;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ml2-news-list a:hover .ml2-news-title{text-decoration:underline;text-underline-offset:4px;text-decoration-color:var(--ml-gold)}
.ml2-news .ml-helper{margin-top:10px;font-size:12px}
.ml2-scrap{margin-bottom:56px;padding:40px clamp(18px,3vw,36px) 14px;background:#efe8da;border-radius:4px;box-shadow:inset 0 0 0 1px #e2d8c6}
.ml2-scrap .ml2-head{margin-bottom:30px}
.ml2-editors{display:flex;flex-wrap:wrap;align-items:center;gap:10px 20px;padding:18px 0 8px;border-top:1px solid var(--ml-border)}
.ml2-editors .ml2-sub{margin:0}
.ml2-editor-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px}
.ml2-editor{display:inline-flex;align-items:center;gap:7px;font-size:13.5px;color:var(--ml-ink)}
.ml2-editor img{border-radius:50%}
.ml2-editor-off{color:var(--ml-muted)}
.ml2-editor button{border:0;background:none;padding:0;font-size:12px;color:var(--ml-muted);text-decoration:underline}
.sb-vault .ml-vault{border-radius:0}
@media(max-width:860px){.ml2-today-grid{grid-template-columns:1fr;gap:28px}.ml2-lead .ml-featured,.ml2-lead .ml-letter{padding:22px 20px 18px}.ml2-all{margin-left:0}}
/* 2차 — 장식 걷어내기: 기울기·테이프·이중선·형광펜·고정폭 영문 소제목·금색 남용을 빼고 글자 크기와 여백으로만 위계를 잡는다. */
.sky-shell:has(.ml-page){background:#fafaf8!important}
.ml-page{--ml-gold:#8a5a2b;--ml-border:#e7e5e0;--ml-muted:#6b6862;--ml-ink:#1a1a1a}
.ml-page .ml-greeting{font:500 13px/1.4 inherit;font-family:inherit;letter-spacing:0;color:var(--ml-muted)}
.ml-page .ml-intro h1{font-family:inherit;font-weight:700;font-size:clamp(24px,2.6vw,30px);letter-spacing:-.03em}
.ml-title-dot{display:none!important}
.ml-page h2,.ml-page .ml2-head h2{font-family:inherit!important;font-weight:700!important;font-size:20px!important;letter-spacing:-.02em}
.ml2-head{margin-bottom:16px}
.ml2-lead .ml-featured,.ml2-lead .ml-letter{border-top:0;border:1px solid var(--ml-border);border-radius:10px;background:#fff;box-shadow:none;padding:24px 26px 20px}
.ml2-lead .ml-letter-link h3{font-family:inherit!important;font-weight:700!important;font-size:clamp(20px,2vw,24px)!important}
.ml2-more a{font-family:inherit;font-weight:600}
.ml2-news-list{border-top:0}
.ml2-news-list li:first-child a{padding-top:4px}
.ml2-cat,.ml-today .ml-letter-meta span,.sb-meta span{color:var(--ml-muted)!important}
.ml2-scrap{padding:0;background:none;box-shadow:none;border-radius:0}
.sb{columns:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
.sb-clip{margin:0;transform:none!important;clip-path:none!important;border:1px solid var(--ml-border)!important;border-radius:10px;background:#fff;box-shadow:none;padding:20px}
.sb-clip::before{display:none!important}
.sb-clip:hover{transform:none!important;box-shadow:none;border-color:#cfccc5!important}
.ml-page .sb-letter h3{font-family:inherit;font-weight:700;font-size:16px}
.sb-meta{font:500 12px/1.4 inherit;font-family:inherit;letter-spacing:0}
.sb-quote{background:#fff}
.ml-page .sb-quote blockquote{display:block;background:none;font-family:inherit;font-size:15px;font-weight:500;line-height:1.8}
.sb-quote svg{color:var(--ml-muted)}
.sb-vault{padding:0;border:0!important}
.sb-vault .ml-vault{height:100%;border-radius:10px;background:#1f2228}
.ml-vault::before{display:none}
.ml-vault-kicker{font:500 12px/1.4 inherit;font-family:inherit;letter-spacing:0;color:#c9b38f}
.ml-vault strong{font-family:inherit}
.sb-empty{grid-column:1/-1}
.sb{align-items:start}
.ml-page .sb-quote blockquote{display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden;font-size:14.5px}
.sb-quote{background:#f5f1e7!important}
.sb-vault .ml-vault{height:auto;min-height:112px}
/* 건너뛰기 링크로 main에 초점이 갈 때 본문 전체에 파란 테두리가 생기던 것 — 마우스 클릭·이동 때는 숨긴다. */
.ml-page:focus,.ml-page:focus-visible{outline:none}
`;

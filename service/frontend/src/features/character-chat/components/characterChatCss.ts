export const CHARACTER_CHAT_CSS = `
.cc { min-height: 100vh; background: #0c0b0a; color: #f1ece2; font-family: var(--font-sans, 'Noto Sans KR', sans-serif); display: flex; justify-content: center; word-break: keep-all; overflow-wrap: break-word; }
.cc-col { position: relative; width: min(560px, 100%); min-height: 100vh; padding-bottom: 110px; }
.cc button { word-break: keep-all; font: inherit; color: inherit; cursor: pointer; background: none; border: 0; text-align: left; }
.cc button.cc-voice { margin: 0; padding: 9px 16px; border-radius: 999px; background: #f1ece2; color: #0c0b0a !important; font-size: 13px; font-weight: 700; }
.cc-pli { position: relative; list-style: none; }
.cc button.cc-like { position: absolute; top: 12px; right: 12px; left: auto; z-index: 4; width: 32px; height: 32px; border-radius: 50%; background: rgba(12,11,10,.55); text-align: center; font-size: 16px; line-height: 32px; padding: 0; color: #f1ece2; backdrop-filter: none; }
.cc button.cc-like[aria-pressed=true] { color: #ff6b81; }
.cc-p-stat { font-size: 11px; color: #cfc7b8; }
.cc-acts { display: flex; align-items: center; gap: 8px; margin-top: 14px; flex-wrap: wrap; }
.cc button.cc-heart { padding: 9px 14px; border-radius: 999px; border: 1px solid rgba(241,236,226,.25); font-size: 13px; }
.cc button.cc-heart[aria-pressed=true] { color: #ff6b81; border-color: #ff6b81; }
.cc-chatn { font-size: 12.5px; color: #a79f90; }
.cc-for { color: #a79f90; font-size: 13px; }
.cc-tags-pad { padding: 0 18px; margin-top: 0; }
.cc-thumb-sm { width: 56px; height: 56px; }
.cc-empty-l { text-align: left; margin: 0 18px; }
.cc-ask { display: flex; flex-direction: column; gap: 8px; padding: 0 18px; }
.cc-ask span { align-self: flex-start; padding: 10px 14px; border-radius: 16px; border-top-left-radius: 5px; background: #211e1b; font-size: 13.5px; color: #d9d2c4; }
.cc-ci { display: block; }
.cc-ci-hero { position: relative; height: 460px; overflow: hidden; }
.cc-ci-hero::after { content: ''; position: absolute; inset: auto 0 0; height: 55%; background: linear-gradient(transparent, rgba(8,7,6,.82)); z-index: 1; }
.cc-ci-hero .cc-p-img { object-position: center 14%; }
.cc-ci-say { position: absolute; left: 16px; right: 16px; bottom: 22px; z-index: 2; }
.cc-ci-say p { margin: 0 0 12px; max-width: 420px; padding: 14px 18px; border-radius: 20px; border-top-left-radius: 6px; background: rgba(241,236,226,.96); color: #0c0b0a; font-size: 17px; font-weight: 700; line-height: 1.5; letter-spacing: -.02em; word-break: keep-all; }
.cc button.cc-ci-voice { padding: 9px 16px; border-radius: 999px; background: rgba(12,11,10,.7); color: #f1ece2; font-size: 13px; font-weight: 700; }
.cc-ci-body { padding: 20px 16px 120px; }
.cc-ci-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.cc-ci-head h1 { margin: 0; font-size: 28px; font-weight: 800; letter-spacing: -.03em; }
.cc-ci-head span { font-size: 13px; color: #b8b0a1; }
.cc-ci-traits { margin: 12px 0 0; }
.cc-ci-traits span { background: #1c1916; color: #e5ded0; font-size: 13px; }
.cc-ci-h { margin: 26px 0 10px; font-size: 15px; color: #b8b0a1; font-weight: 700; }
.cc-ci-qs { display: flex; flex-direction: column; gap: 8px; }
.cc .cc-ci-qs button { padding: 14px 16px; border-radius: 16px; background: #1c1916; border: 1px solid rgba(241,236,226,.1); font-size: 15px; font-weight: 600; color: #f1ece2; text-align: left; transition: background .15s ease, transform .15s ease; }
.cc .cc-ci-qs button:hover { background: #26221e; transform: translateY(-1px); }
.cc .cc-ci-qs button::after { content: ' →'; color: #8a8172; }
.cc-ci-talk { display: flex; flex-direction: column; gap: 14px; margin-top: 28px; }
.cc-ci-b p { font-size: 15.5px; background: #1c1916; }
.cc .cc-ci-topic { align-self: flex-start; max-width: 92%; display: flex; flex-direction: column; gap: 4px; padding: 12px 16px; border-radius: 16px; background: #26221e; }
.cc-ci-topic b { font-size: 14.5px; line-height: 1.45; }
.cc-ci-topic small { font-size: 12.5px; color: #b8b0a1; }
@media (min-width: 900px) {
  .cc-ci { display: grid; grid-template-columns: minmax(0, 46%) minmax(0, 1fr); gap: 40px; width: min(1040px, 100%); margin: 0 auto; padding: 28px 24px 0; align-items: start; }
  .cc-ci-hero { position: sticky; top: 28px; height: calc(100vh - 56px); max-height: 780px; border-radius: 26px; }
  .cc-ci-body { padding: 8px 0 140px; }
  .cc-ci-head h1 { font-size: 36px; }
  .cc-ci-say p { font-size: 19px; }
  .cc-ci .cc-cta { position: static; width: auto; padding: 28px 0 0; background: none; }
  .cc-ci .cc-go { max-width: 420px; }
  .cc-ci-body { padding-bottom: 60px; }
}
.cc-soon .cc-poster { cursor: default; pointer-events: none; }
.cc-soon .cc-p-img { filter: grayscale(1) blur(1.5px); opacity: .38; }
.cc-soon .cc-poster::before { background: linear-gradient(transparent 40%, rgba(0,0,0,.55)); }
.cc-soon-tag { position: absolute; top: 12px; left: 12px; z-index: 3; padding: 4px 9px; border-radius: 999px; background: rgba(12,11,10,.72); color: #f1ece2; font-size: 10px; font-weight: 800; letter-spacing: .08em; }
.cc-who { display: flex; align-items: center; gap: 10px; min-width: 0; padding: 0 4px; }
.cc-who span { display: flex; flex-direction: column; min-width: 0; }
.cc-top .cc-who b { padding: 0; text-align: left; font-size: 14.5px; }
.cc-who small { font-size: 11.5px; color: #a79f90; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.cc-room-top { grid-template-columns: 40px 1fr 12px; }
.cc-col.cc-wide { width: min(1120px, 100%); }
.cc-wide .cc-brand, .cc-wide .cc-title, .cc-wide .cc-chips { padding-left: 18px; padding-right: 18px; }
.cc-wide .cc-title { margin-left: 0; margin-right: 0; }
.cc-chips button:not([aria-selected=true]):not(:first-child) { padding: 0 4px; background: none; }
.cc-chips button:not([aria-selected=true]):not(:first-child) .cc-cn { display: none; }
.cc-chips button[aria-selected=true] .cc-cn { display: inline; }
.cc-chips .cc-face { box-shadow: 0 0 0 2px rgba(241,236,226,.14); }
.cc-chips button[aria-selected=true] .cc-face { box-shadow: 0 0 0 2px #0c0b0a; }
.cc-pli { animation: cc-rise .5s cubic-bezier(.2,.8,.2,1) both; }
.cc-feat { grid-column: span 2; }
.cc .cc-feat button.cc-poster { aspect-ratio: 4 / 3; }
.cc-feat .cc-p-img { object-position: center 18%; }
.cc-feat .cc-p-bot b.cc-hook { font-size: 24px; -webkit-line-clamp: 2; }
.cc-feat .cc-p-line { font-size: 13.5px; }
.cc-poster::after { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none; background: linear-gradient(to top, color-mix(in srgb, var(--ac, #444) 26%, #050403) 0%, color-mix(in srgb, var(--ac, #444) 8%, transparent) 38%, transparent 60%); mix-blend-mode: normal; }
@media (min-width: 900px) {
  .cc-wide .cc-grid { grid-template-columns: repeat(4, 1fr); gap: 14px; padding: 4px 18px 0; }
  .cc-wide .cc-feat { grid-row: span 2; }
  .cc .cc-wide .cc-feat button.cc-poster, .cc-wide .cc-feat button.cc-poster { aspect-ratio: auto; height: 100%; }
  .cc-wide .cc-feat .cc-p-bot b.cc-hook { font-size: 30px; }
  .cc-wide .cc-brand { justify-content: flex-start; gap: 36px; padding-top: 22px; }
  .cc-wide .cc-nav { position: static; transform: none; }
  .cc-wide .cc-pill { padding: 0; gap: 22px; background: none; border: 0; box-shadow: none; }
  .cc-wide .cc-pill button { flex-direction: row; gap: 0; min-width: 0; padding: 4px 0; border-radius: 0; font-size: 14.5px; font-weight: 600; color: #8a8172; background: none !important; border-bottom: 2px solid transparent; }
  .cc-wide .cc-pill button[aria-current=page] { color: #f1ece2; border-bottom-color: #f1ece2; }
  .cc-wide .cc-pill svg { display: none; }
  .cc button.cc-poster { aspect-ratio: 3 / 4; }
  .cc-wide .cc-round { display: none; }
  .cc-wide { padding-bottom: 40px; }
  .cc-wide .cc-title { font-size: 28px; }
}
@keyframes cc-rise { from { opacity: 0; transform: translateY(14px); } }
@media (prefers-reduced-motion: reduce) { .cc-pli { animation: none; } }
.cc-brand { display: flex; justify-content: space-between; align-items: center; padding: 16px 16px 6px; }
.cc-logo { font-size: 21px; font-weight: 800; color: #f1ece2; text-decoration: none; letter-spacing: -.03em; }
.cc-logo em { font-style: normal; font-family: var(--font-sans, sans-serif); font-size: 13px; font-weight: 500; color: #d9b45a; margin-left: 6px; letter-spacing: 0; }
.cc-mine { font-size: 12.5px; color: #cfc7b8; text-decoration: none; padding: 6px 12px; border: 1px solid rgba(241,236,226,.2); border-radius: 999px; }
.cc-title { margin: 14px 16px 10px; font-size: 22px; font-weight: 800; letter-spacing: -.03em; }
.cc-chips { display: flex; gap: 8px; overflow-x: auto; padding: 4px 16px 12px; scrollbar-width: none; }
.cc-chips::-webkit-scrollbar { display: none; }
.cc-chips button { flex: none; display: flex; align-items: center; gap: 7px; height: 40px; padding: 0 14px 0 6px; border-radius: 12px; background: #181614; font-size: 13.5px; color: #cfc7b8; }
.cc-chips button:first-child { padding-left: 14px; }
.cc-chips button[aria-selected=true] { background: #f1ece2; color: #0c0b0a; }
.cc-grid { list-style: none; margin: 0; padding: 4px 14px 0; display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
.cc button.cc-poster { position: relative; display: flex; flex-direction: column; justify-content: flex-end; width: 100%; aspect-ratio: 3 / 4.3; padding: 10px; border-radius: 22px; overflow: hidden; }
.cc button.cc-poster { box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
.cc-poster::before { content: ''; position: absolute; inset: 0; z-index: 1; background: linear-gradient(to bottom, transparent 45%, rgba(0,0,0,.5)); }
.cc-p-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center top; }
.cc-p-small { object-fit: contain; object-position: center 30%; padding: 18% 14% 40%; }
.cc-poster-off .cc-p-img { filter: grayscale(.85) brightness(.55); }
.cc-p-news { position: absolute; top: 10px; right: 10px; width: 38px; height: 38px; border-radius: 10px; background: #2a2622 center/cover; border: 2px solid rgba(255,255,255,.7); }
.cc-p-role { font-style: normal; font-size: 12.5px; font-weight: 700; color: #f1ece2; opacity: .85; }
.cc-poster > span { position: relative; z-index: 2; }
.cc-p-news { position: absolute !important; }
.cc-p-top { display: inline-flex; align-items: center; gap: 6px; align-self: flex-start; padding: 3px 10px 3px 3px; border-radius: 999px; background: rgba(12,11,10,.55); }
.cc-p-top em { font-style: normal; font-size: 12px; }
.cc-p-bot { display: flex; flex-direction: column; gap: 5px; padding: 2px 4px 4px; text-shadow: 0 1px 12px rgba(0,0,0,.45); }
.cc-p-bot b { font-size: 15px; line-height: 1.35; letter-spacing: -.01em; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.cc-p-bot b.cc-hook { font-size: 17px; line-height: 1.3; font-weight: 800; letter-spacing: -.03em; -webkit-line-clamp: 3; }
.cc-talk { align-self: flex-start; margin-top: 6px; padding: 7px 13px; border-radius: 999px; background: #f1ece2; color: #0c0b0a; font-size: 12.5px; font-weight: 800; transition: transform .15s ease; }
.cc-talk i { font-style: normal; display: inline-block; transition: transform .15s ease; }
.cc button.cc-poster:hover .cc-talk i, .cc button.cc-poster:focus-visible .cc-talk i { transform: translateX(3px); }
.cc button.cc-poster { transition: transform .2s ease, box-shadow .2s ease; }
.cc button.cc-poster:hover, .cc button.cc-poster:focus-visible { transform: translateY(-3px); box-shadow: 0 14px 34px rgba(0,0,0,.55); }
.cc-p-line { font-size: 12px; color: #d8d1c3; line-height: 1.45; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }
.cc-p-tags { font-size: 11px; color: rgba(241,236,226,.6); letter-spacing: -.01em; }
.cc-empty { margin: 24px 18px; color: #a79f90; font-size: 13.5px; text-align: center; }
.cc-nav { position: fixed; bottom: 14px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 10px; z-index: 8; }
.cc-pill { display: flex; gap: 2px; padding: 6px; border-radius: 999px; background: rgba(28,26,23,.96); border: 1px solid rgba(241,236,226,.1); box-shadow: 0 8px 24px rgba(0,0,0,.5); }
.cc-pill button { display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 72px; padding: 8px 12px 6px; border-radius: 999px; font-size: 11px; color: #8a8172; white-space: nowrap; }
.cc-pill button[aria-current=page] { color: #f1ece2; background: rgba(241,236,226,.12); }
.cc-round { width: 56px; height: 56px; border-radius: 50%; display: grid; place-items: center; background: #d9b45a; color: #0c0b0a; font-weight: 800; font-size: 12px; letter-spacing: -.02em; text-decoration: none; box-shadow: 0 8px 24px rgba(0,0,0,.5); }
.cc-top { position: sticky; top: 0; z-index: 5; display: grid; grid-template-columns: 40px 1fr 40px; align-items: center; height: 54px; background: rgba(12,11,10,.94); border-bottom: 1px solid rgba(241,236,226,.08); }
.cc-top b { text-align: center; font-size: 15px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; padding: 0 8px; }
.cc-back { font-size: 28px; line-height: 1; padding: 0 12px; text-decoration: none; color: inherit; }
.cc-lead { margin: 18px 18px 6px; color: #a79f90; font-size: 13.5px; }
.cc-tabs { display: flex; gap: 6px; padding: 6px 14px 12px; }
.cc-tabs button { padding: 8px 15px; border-radius: 999px; font-size: 13.5px; color: #a79f90; border: 1px solid rgba(241,236,226,.14); }
.cc-tabs button[aria-selected=true] { background: #f1ece2; color: #0c0b0a; border-color: #f1ece2; }
.cc-list { list-style: none; margin: 0; padding: 0 14px; display: flex; flex-direction: column; gap: 10px; }
.cc button.cc-card { display: flex; gap: 14px; width: 100%; padding: 12px; border-radius: 14px; background: #181614; align-items: center; }
.cc button.cc-card:hover, .cc button.cc-card:focus-visible { background: #211e1b; }
.cc-thumb { flex: none; width: 92px; height: 92px; border-radius: 10px; background: #2a2622 center/cover no-repeat; }
.cc-card-tx { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.cc-card-tx b { font-size: 15px; line-height: 1.4; letter-spacing: -.01em; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.cc-card-tx b small { font-size: 12px; font-weight: 400; color: #a79f90; }
.cc-cat { font-size: 11.5px; color: #d9b45a; }
.cc-deck { font-size: 13px; color: #a79f90; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.cc-by { display: flex; align-items: center; gap: 6px; margin-top: 2px; }
.cc-by em { font-style: normal; font-size: 12px; color: #cfc7b8; }
.cc-face { border-radius: 50%; object-fit: cover; flex: none; }
.cc-ed { align-items: center; }
.cc-hero { position: relative; height: 380px; background: #2a2622 center/cover no-repeat; }
.cc-hero-char { height: 420px; overflow: hidden; }
.cc-hero-char .cc-p-img { object-position: center 12%; }
.cc-hero-sm { height: 250px; }
.cc-hero-sm .cc-p-small { padding: 56px 100px 60px; object-position: center; }
.cc-hero-sm .cc-hero-tag { bottom: 70px; }
.cc-hero-tag { position: absolute; left: 16px; bottom: 82px; z-index: 2; font-size: 12.5px; padding: 4px 11px; border-radius: 999px; background: rgba(12,11,10,.7); }
.cc-sheet-row { display: flex; gap: 12px; align-items: flex-start; justify-content: space-between; }
.cc-sheet-photo { flex: none; width: 56px; height: 56px; border-radius: 12px; background: #2a2622 center/cover; }
.cc-scene { align-self: stretch; display: flex; flex-direction: column; gap: 5px; padding: 14px 16px; border-radius: 14px; background: #181614; font-size: 13px; line-height: 1.6; }
.cc-scene b { font-size: 12px; color: #d9b45a; }
.cc-scene span { color: #d9d2c4; }
.cc-scene em { color: #8a8172; font-size: 12.5px; }
.cc-hero::after { content: ''; position: absolute; z-index: 1; inset: auto 0 0; height: 160px; background: linear-gradient(transparent, #0c0b0a); }
.cc button.cc-float { position: absolute; top: 12px; left: 6px; z-index: 2; width: 40px; height: 40px; border-radius: 50%; background: rgba(12,11,10,.55); text-align: center; padding: 0; }
.cc-sheet { margin: -70px 14px 0; position: relative; z-index: 2; padding: 18px; border-radius: 16px; background: #181614; }
.cc-sheet h1 { margin: 0 0 6px; font-size: 21px; line-height: 1.35; letter-spacing: -.03em; font-weight: 800; }
.cc-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
.cc-tags span { font-size: 12px; padding: 5px 10px; border-radius: 999px; background: #2a2622; color: #cfc7b8; }
.cc-h { margin: 26px 18px 10px; font-size: 16px; }
.cc-detail { margin: 0 18px; font-size: 14px; line-height: 1.8; color: #d9d2c4; }
.cc-detail p { margin: 0 0 8px; }
.cc-more { display: block; margin: 8px auto 0; padding: 6px 16px; border: 1px solid rgba(241,236,226,.2) !important; border-radius: 999px; font-size: 12px; }
.cc button.cc-cast { display: flex; gap: 12px; align-items: center; width: calc(100% - 28px); margin: 0 14px 8px; padding: 12px 14px; border-radius: 14px; background: #181614; }
.cc button.cc-cast:hover, .cc button.cc-cast:focus-visible { background: #211e1b; }
.cc-cast span { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.cc-cast small { font-size: 12.5px; color: #a79f90; }
.cc-casts { display: flex; flex-direction: column; }
.cc-cta { position: fixed; bottom: 0; width: min(560px, 100%); padding: 12px 14px 18px; display: flex; gap: 10px; background: linear-gradient(transparent, #0c0b0a 40%); z-index: 6; }
.cc button.cc-go { flex: 1; height: 50px; border-radius: 14px; background: #f1ece2; color: #0c0b0a !important; text-align: center !important; font-weight: 700; font-size: 15px; }
.cc button.cc-save { width: 50px; height: 50px; border-radius: 14px; background: #f1ece2; color: #0c0b0a !important; font-size: 20px; text-align: center !important; padding: 0; }
.cc-room { display: flex; flex-direction: column; min-height: 100vh; }
.cc-stage { flex: 1; padding: 14px 16px 170px; display: flex; flex-direction: column; gap: 12px; }
.cc-notice { margin: 0 4px 8px; text-align: center; font-size: 11px; color: #6f675a; line-height: 1.5; }
.cc-tip { align-self: center; max-width: 88%; text-align: center; padding: 10px 16px; border-radius: 12px; background: #181614; font-size: 12.5px; }
.cc-tip b { display: block; font-size: 12px; margin-bottom: 3px; color: #d9b45a; }
.cc-tip span { color: #cfc7b8; }
.cc-act { margin: 6px 4px; font-style: italic; color: #a79f90; font-size: 13.5px; line-height: 1.7; }
.cc-msg { display: flex; flex-direction: column; gap: 5px; max-width: 86%; }
.cc-msg p { margin: 0; padding: 11px 15px; border-radius: 18px; font-size: 14.5px; line-height: 1.65; white-space: pre-wrap; word-break: keep-all; }
.cc-msg.cc-ed { align-self: flex-start; align-items: flex-start; }
.cc-msg.cc-ed p { background: #211e1b; border-top-left-radius: 6px; }
.cc-msg.cc-me { align-self: flex-end; }
.cc-msg.cc-me p { background: #f1ece2; color: #0c0b0a; border-top-right-radius: 6px; }
.cc-msg small { font-size: 12px; color: #8a8172; padding-left: 4px; }
.cc-name { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: #cfc7b8; }
.cc-name em { font-style: normal; }
.cc-ev { list-style: none; margin: 0; padding: 0 4px; font-size: 12px; display: flex; flex-direction: column; gap: 3px; }
.cc-ev a { color: #d9b45a; text-decoration: underline; text-underline-offset: 2px; }
.cc-dots { color: #a79f90; }
.cc-persona { margin-top: 18px; padding-top: 16px; border-top: 1px solid rgba(241,236,226,.1); }
.cc-persona h3 { margin: 12px 0 6px; font-size: 15px; }
.cc-persona p { margin: 0 0 10px; font-size: 13px; color: #a79f90; }
.cc-persona p button { color: #d9b45a; margin-left: 6px; }
.cc button.cc-set { width: 100%; padding: 14px; border-radius: 14px; background: #211e1b; text-align: center !important; font-size: 14px; }
.cc-sit { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.cc-sit button { padding: 8px 13px; border-radius: 999px; border: 1px solid rgba(241,236,226,.2); font-size: 13px; }
.cc-switch { display: flex; gap: 10px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; }
.cc-switch button { flex: none; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.cc-switch small { font-size: 11px; color: #a79f90; }
.cc-input { position: fixed; bottom: 0; width: min(560px, 100%); padding: 8px 12px 16px; background: #0c0b0a; border-top: 1px solid rgba(241,236,226,.08); z-index: 6; }
.cc-sug { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
.cc-sug button { padding: 7px 12px; border-radius: 999px; background: #211e1b; font-size: 12.5px; }
.cc-input form { display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 16px; border-radius: 26px; background: #181614; }
.cc-input input { flex: 1; min-width: 0; background: none; border: 0; outline: 0; color: inherit; font: inherit; font-size: 14px; padding: 8px 0; }
.cc button.cc-rec { font-size: 12px; padding: 7px 11px; border-radius: 999px; background: #2a2622; white-space: nowrap; }
.cc button.cc-send { width: 38px; height: 38px; border-radius: 50%; background: #f1ece2; color: #0c0b0a !important; text-align: center !important; padding: 0; font-size: 18px; }
.cc-send:disabled { opacity: .3; cursor: default; }
.cc button.cc-char { display: flex; flex-direction: column; gap: 10px; width: 100%; padding: 16px; border-radius: 18px; background: #181614; }
.cc button.cc-char:hover, .cc button.cc-char:focus-visible { background: #211e1b; }
.cc-char-top { display: flex; align-items: center; gap: 12px; }
.cc-char-top span { display: flex; flex-direction: column; gap: 2px; }
.cc-char-top b { font-size: 17px; }
.cc-char-top small { font-size: 12px; color: #a79f90; }
.cc-live { margin-left: auto; font-style: normal; font-size: 11.5px; color: #0c0b0a; background: #d9b45a; padding: 3px 9px; border-radius: 999px; }
.cc-topic { font-size: 12.5px; color: #a79f90; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }
.cc-topic::before { content: '주제 · '; color: #d9b45a; }
.cc-say { padding: 12px 15px; border-radius: 16px; border-top-left-radius: 5px; font-size: 14px; line-height: 1.6; word-break: keep-all; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.cc-rest { background: transparent; border: 1px dashed rgba(241,236,226,.2); }
.cc-rest:hover, .cc-rest:focus-visible { background: #181614; }
.cc-live-off { background: transparent; color: #a79f90; border: 1px solid rgba(241,236,226,.25); }
.cc-topic-off::before { content: ''; }
.cc-join { font-size: 12.5px; color: #cfc7b8; }
@media (prefers-reduced-motion: no-preference) { .cc-msg { animation: cc-in .25s ease both; } }
@keyframes cc-in { from { opacity: 0; transform: translateY(6px); } }
`;

export const CHARACTER_CHAT_CSS = `
.cc { min-height: 100vh; background: #101012; color: #f7f6fc; font-family: var(--font-sans, 'Noto Sans KR', sans-serif); display: flex; justify-content: center; word-break: keep-all; overflow-wrap: break-word; }
.cc-col { position: relative; width: min(560px, 100%); min-height: 100vh; padding-bottom: 110px; }
.cc button { word-break: keep-all; font: inherit; color: inherit; cursor: pointer; background: none; border: 0; text-align: left; }
.cc button.cc-heart { min-width:44px; min-height:44px; text-align:center; font-size:20px; }
.cc button.cc-heart[aria-pressed=true] { color: #ff6b81; }
.cc-ci { display: block; }
.cc-ci-hero { position: relative; height: 460px; overflow: hidden; }
.cc-ci-hero::after { content: ''; position: absolute; inset: auto 0 0; height: 60%; background: linear-gradient(transparent, rgba(10,10,12,.95) 92%); z-index: 1; }
.cc-ci-hero .cc-p-img { object-position: center 14%; }
.cc-ci-say { position: absolute; left: 16px; right: 16px; bottom: 22px; z-index: 2; }
.cc-ci-say p { margin: 0 0 12px; max-width: 420px; text-shadow:0 1px 6px #0008; color:white; font-size:17px; font-weight:600; line-height: 1.5; letter-spacing: -.02em; word-break: keep-all; }
.cc-ci-body { padding: 20px 16px 120px; }
.cc-ci-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.cc-ci-head h1 { margin: 0; font-size: 28px; font-weight: 800; letter-spacing: -.03em; }
.cc-ci-head span { font-size: 13px; color: #bdbace; }
.cc-ci-traits { margin: 12px 0 0; }
.cc-ci-traits span { background: #1e1e29; color: #e5ded0; font-size: 13px; }
.cc-ci-h { margin: 26px 0 10px; font-size: 15px; color: #bdbace; font-weight: 700; }
.cc-ci-qs { display: flex; flex-direction: column; gap: 8px; }
.cc .cc-ci-qs button { padding: 12px 0; font-size: 15px; font-weight: 600; color: #f7f6fc; text-align: left; transition: background .15s ease, transform .15s ease; }
.cc .cc-ci-qs button:hover { color:var(--accent); }
.cc .cc-ci-qs button::after { content: ' →'; color: #a9a5bb; }
.cc-ci-talk { display: flex; flex-direction: column; gap: 14px; margin-top: 28px; }
.cc-ci-b p { font-size: 15.5px; background: #1e1e29; }
.cc .cc-ci-topic { align-self: flex-start; max-width: 92%; display: flex; flex-direction: column; gap: 4px; padding: 12px 16px; border-radius: 16px; background: #242431; }
.cc-ci-topic b { font-size: 14.5px; line-height: 1.45; }
.cc-ci-topic small { font-size: 12.5px; color: #bdbace; }
@media (min-width: 900px) {
  .cc-ci { display: grid; grid-template-columns: minmax(0, 46%) minmax(0, 1fr); gap: 40px; width: min(1040px, 100%); margin: 0 auto; padding: 28px 24px 0; align-items: start; }
  .cc-ci-hero { position: sticky; top: 28px; height: calc(100vh - 56px); max-height: 780px; border-radius: 8px; }
  .cc-ci-body { padding: 8px 0 140px; }
  .cc-ci-head h1 { font-size: 36px; }
  .cc-ci-say p { font-size: 19px; }
  .cc-ci .cc-cta { position: static; width: auto; padding: 28px 0 0; background: none; }
  .cc-ci .cc-go { max-width: 420px; }
  .cc-ci-body { padding-bottom: 60px; }
}
.cc-who { display: flex; align-items: center; gap: 10px; min-width: 0; padding: 0 4px; }
.cc-who span { display: flex; flex-direction: column; min-width: 0; }
.cc-top .cc-who b { padding: 0; text-align: left; font-size: 14.5px; }
.cc-who small { font-size: 11.5px; color: #aaaabd; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.cc-p-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center top; }
.cc-p-small { object-fit: contain; object-position: center 30%; padding: 18% 14% 40%; }
.cc-top { position: sticky; top: 0; z-index: 5; display: grid; grid-template-columns: 40px 1fr 40px; align-items: center; height: 54px; background: rgba(12,11,10,.94); border-bottom: 1px solid rgba(241,236,226,.08); }
.cc-top b { text-align: center; font-size: 15px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; padding: 0 8px; }
.cc-back { font-size: 28px; line-height: 1; padding: 0 12px; text-decoration: none; color: inherit; }
.cc-list { list-style: none; margin: 0; padding: 0 14px; display: flex; flex-direction: column; gap: 10px; }
.cc button.cc-card { display: flex; gap: 14px; width: 100%; padding: 12px; border-radius: 14px; background: #191922; align-items: center; }
.cc button.cc-card:hover, .cc button.cc-card:focus-visible { background: #242431; }
.cc-thumb { flex: none; width: 92px; height: 92px; border-radius: 10px; background: #2a2938 center/cover no-repeat; }
.cc-card-tx { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.cc-card-tx b { font-size: 15px; line-height: 1.4; letter-spacing: -.01em; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.cc-cat { font-size: 11.5px; color: var(--accent); }
.cc-deck { font-size: 13px; color: #aaaabd; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.cc-face { border-radius: 50%; object-fit: cover; flex: none; }
.cc-ed { align-items: center; }
.cc-hero { position: relative; height: 380px; background: #2a2938 center/cover no-repeat; }
.cc-hero-char { height: 420px; overflow: hidden; }
.cc-story-hero { height:clamp(200px,35vh,280px); }
.cc-hero-char .cc-p-img { object-position: center 12%; }
.cc-hero-sm { height: 250px; }
.cc-hero-sm .cc-p-small { padding: 56px 100px 60px; object-position: center; }
.cc-hero-sm .cc-hero-tag { bottom: 70px; }
.cc-hero-tag { position: absolute; left: 16px; bottom: 82px; z-index: 2; font-size: 12.5px; padding: 4px 11px; border-radius: 999px; background: rgba(12,11,10,.7); }
.cc-sheet-row { display: flex; gap: 12px; align-items: flex-start; justify-content: space-between; }
.cc-sheet-photo { flex: none; width: 56px; height: 56px; border-radius: 12px; background: #2a2938 center/cover; }
.cc-scene { align-self: stretch; display: flex; flex-direction: column; gap: 5px; padding: 14px 16px; border-radius: 14px; background: #191922; font-size: 13px; line-height: 1.6; }
.cc-scene b { font-size: 12px; color: var(--accent); }
.cc-scene span { color: #d9d7e5; }
.cc-scene em { color: #a9a5bb; font-size: 12.5px; }
.cc-hero::after { content: ''; position: absolute; z-index: 1; inset: auto 0 0; height: 160px; background: linear-gradient(transparent, #0d0e13); }
.cc button.cc-float { position: absolute; top: 12px; left: 6px; z-index: 2; width: 40px; height: 40px; border-radius: 50%; background: rgba(12,11,10,.55); text-align: center; padding: 0; }
.cc-sheet { margin: -70px 14px 0; position: relative; z-index: 2; padding: 18px; border-radius: 16px; background: #191922; }
.cc-sheet h1 { margin: 0 0 6px; font-size: 21px; line-height: 1.35; letter-spacing: -.03em; font-weight: 800; }
.cc-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
.cc-tags span { font-size: 12px; padding: 5px 10px; border-radius: 999px; background: #2a2938; color: #cdccdc; }
.cc-h { margin: 26px 18px 10px; font-size: 16px; }
.cc-detail { margin: 0 18px; font-size: 14px; line-height: 1.8; color: #d9d7e5; }
.cc-detail p { margin: 0 0 8px; }
.cc-more { display: block; margin: 8px auto 0; padding: 6px 16px; text-decoration:underline; font-size: 12px; }
.cc-perspectives { margin:32px 18px 20px; }
.cc-perspectives h2 { margin:0 0 12px; font-size:23px; letter-spacing:-.05em; }
.cc-perspectives ul { list-style:none; padding:0; margin:0; }
.cc-perspectives li { border-top:1px solid #ffffff18; }
.cc-perspectives li button { display:flex; width:100%; align-items:flex-start; gap:12px; padding:15px 0; }
.cc-perspectives li button > svg { flex:none; margin-top:4px; color:#a4a3ad; }
.cc-perspective-body { display:grid; min-width:0; flex:1; gap:3px; }
.cc-perspective-byline { display:flex; align-items:baseline; gap:8px; font-size:14px; }
.cc-perspective-byline span,.cc-perspective-caption { color:#b8b5bf; }
.cc-perspective-caption { margin-top:2px; font-size:11px; }
.cc-perspective-line { font-size:14px; line-height:1.55; color:#f1eff3; }
.cc-perspectives li button:is(:hover,:focus-visible) .cc-perspective-line { text-decoration:underline; text-underline-offset:4px; }
.cc-perspectives .cc-perspective-guide { display:inline-flex; align-items:center; gap:7px; min-height:44px; color:#c3bfcc; font-size:13px; }
.cc-sheet > .cc-cat { display:inline-block; margin-top:10px; }
.cc-cta { position: fixed; bottom: 0; width: min(560px, 100%); padding: 12px 14px 18px; display: flex; gap: 10px; background: linear-gradient(transparent, #0d0e13 40%); z-index: 6; }
.cc button.cc-go { flex: 1; height: 50px; border-radius: 8px; background: #f7f6fc; color: #0d0e13 !important; text-align: center !important; font-weight: 700; font-size: 15px; }
.cc button.cc-save { width: 50px; height: 50px; border-radius: 8px; background: #f7f6fc; color: #0d0e13 !important; font-size: 20px; text-align: center !important; padding: 0; }
.cc-msg { display: flex; flex-direction: column; gap: 5px; max-width: 86%; }
.cc-msg p { margin: 0; padding: 11px 15px; border-radius: 18px; font-size: 14.5px; line-height: 1.65; white-space: pre-wrap; word-break: keep-all; }
.cc-msg.cc-ed { align-self: flex-start; align-items: flex-start; }
.cc-msg.cc-ed p { background: #242431; border-top-left-radius: 6px; }
.cc-msg.cc-me { align-self: flex-end; }
.cc-msg.cc-me p { background: #f7f6fc; color: #0d0e13; border-top-right-radius: 6px; }
.cc-msg small { font-size: 12px; color: #a9a5bb; padding-left: 4px; }
.cc-name { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: #cdccdc; }
.cc-name em { font-style: normal; }
.cc-ev { list-style: none; margin: 0; padding: 0 4px; font-size: 12px; display: flex; flex-direction: column; gap: 3px; }
.cc-ev a { color: var(--accent); text-decoration: underline; text-underline-offset: 2px; }
.cc-dots { color: #aaaabd; }
.cc-sit { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.cc-sit button { padding: 8px 13px; border-radius: 6px; background:#222226; font-size: 13px; }
.cc-switch { display: flex; gap: 10px; overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; }
.cc-switch button { flex: none; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.cc-switch small { font-size: 11px; color: #aaaabd; }
.cc-sug { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
.cc-sug button { padding:7px 12px; font-size:12.5px; background:#232328; border-radius:7px; min-height:38px; }
.cc-input form { display: flex; align-items: flex-end; gap: 8px; padding: 6px 6px 6px 16px; border-radius: 21px; background: #1d1d24; }
.cc-input textarea { flex:1; min-width:0; background:none; border:0; color:inherit; font:inherit; font-size:16px; line-height:22px; padding:8px 0; min-height:38px; max-height:min(126px,24dvh); resize:none; overflow-y:auto; }
.cc-input form small { font-size:11px; color:#c0bccb; line-height:38px; font-variant-numeric:tabular-nums; }
.cc-input .cc-send { display:grid; place-items:center; flex:none; }
.cc button.cc-send { width: 38px; height: 38px; border-radius: 50%; background: #f7f6fc; color: #0d0e13 !important; text-align: center !important; padding: 0; font-size: 18px; }
.cc-send:disabled { opacity: .3; cursor: default; }

.cc-col.cc-thread { width:min(700px,100%); padding:0; min-height:0; }
.cc-room { height:100vh; height:100dvh; display:flex; flex-direction:column; }
.cc-room-top { grid-template-columns:44px minmax(0,1fr) auto; flex:none; height:64px; }
.cc .cc-alternate, .cc-tools button, .cc-retry button, .cc-retry a { padding:10px; font-weight:600; color:var(--highlight); font-size:13px; }
.cc-switch { justify-content:space-evenly; padding:12px; flex:none; border-bottom:1px solid var(--line); }
.cc-switch small { color:#dcd3c8; }
.cc-stage { flex:1; min-height:0; overflow:auto; padding:20px 16px; display:flex; flex-direction:column; gap:16px; }
.cc-stage > * { flex-shrink:0; }
.cc-scene button { color:#f7f5ff; font-size:17px; font-weight:700; padding:0; line-height:1.45; }
.cc-input { flex:none; border-top:1px solid var(--line); padding:4px 14px max(10px,env(safe-area-inset-bottom)); }
.cc-tools { display:flex; justify-content:space-between; }
.cc-sit,.cc-sug { display:flex; flex-wrap:wrap; gap:6px; max-height:18dvh; overflow-y:auto; margin:0 0 10px; }
.cc-sit [aria-pressed=true] { color:var(--highlight); }
.cc-notice { font-size:11px; color:#aeaabb; margin:8px 0 0; text-align:center; }
.cc-retry { display:flex; align-items:center; gap:6px; }
.cc-retry a { text-decoration:underline; }
.cc { --accent:#d7b7ff; --tint:#38234f; --highlight:var(--accent); --line:#ffffff1c; overflow-wrap:anywhere; letter-spacing:-.025em; }
.cc * { box-sizing:border-box; }
.cc :focus-visible { outline:2px solid var(--highlight); outline-offset:3px; }
.cc .cc-back { font-size:28px; text-align:center; padding:0; }
.cc-col.cc-wide { width:min(1216px,100%); padding:0 32px 54px; }
.cc-brand, .cc-heading, .cc-lineup, .cc-guide { display:flex; justify-content:space-between; align-items:center; gap:16px; }
.cc-brand { height:86px; }
.cc-logo { font:italic 1000 27px/1 Arial,sans-serif; color:white; text-decoration:none; display:flex; align-items:center; letter-spacing:-.07em; }
.cc-logo em { font:inherit; color:var(--highlight); margin-left:5px; }
.cc-logo svg { color:var(--highlight); margin:-5px 0 0 6px; rotate:-12deg; }
.cc-pill { display:flex; gap:4px; }
.cc-pill button { display:flex; align-items:center; justify-content:center; gap:7px; font-size:14px; padding:0 18px; min-height:44px; font-weight:550; color:#aaa9ac; }
.cc-pill button[aria-current=page] { color:white; font-weight:750; }
.cc-pill svg { width:17px; }
.cc-pill button[aria-current=page] svg { color:var(--highlight); }
.cc-stage-cover { min-height:clamp(425px,37vw,485px); isolation:isolate; position:relative; overflow:hidden; display:flex; align-items:center; touch-action:pan-y pinch-zoom; }
.cc .cc-stage-art { position:absolute; right:0; top:0; width:68%; height:100%; padding:0; z-index:-1; mask-image:linear-gradient(to right,transparent,#000 44%); }
.cc-stage-art img { width:100%; height:100%; object-fit:cover; object-position:50% 18%; display:block; }
.cc-stage-art::after { content:''; position:absolute; inset:0; background:linear-gradient(0deg,#101012 0%,transparent 24%),linear-gradient(90deg,#101012,transparent 50%); }
.cc .cc-stage-art:focus-visible { outline-offset:-5px; }
.cc-stage-copy { width:51%; padding:44px 0; min-width:0; }
.cc-kicker { display:flex; align-items:center; gap:10px; font-size:14px; color:#c5c3c9; font-weight:550; }
.cc-kicker i { width:3px; height:3px; background:currentColor; border-radius:50%; }
.cc-stage-copy h1 { margin:18px 0 14px -4px; font-size:clamp(62px,5.8vw,84px); line-height:1.05; font-weight:850; letter-spacing:-.08em; color:#fff; display:flex; align-items:center; gap:18px; }
.cc-stage-copy h1 svg { width:1.95em; height:auto; color:var(--accent); transform:rotate(-10deg); }
.cc-stage-copy p { font-weight:550; font-size:clamp(19px,1.75vw,25px); letter-spacing:-.045em; margin:0; line-height:1.45; }
.cc .cc-wave { display:inline-flex; align-items:center; height:44px; margin-top:5px; padding:0 8px 0 0; gap:9px; color:var(--accent); font-weight:600; font-size:13px; }
.cc-wave span { display:flex; align-items:center; gap:2px; }
.cc-wave i { width:2px; background:currentColor; border-radius:3px; }
.cc .cc-feature-story { display:flex; gap:10px; align-items:center; min-height:44px; margin:19px 0 13px; max-width:94%; padding:0; }
.cc-feature-story span { color:var(--accent); font-weight:730; font-size:13px; flex:none; }
.cc-feature-story b { font-size:16px; font-weight:550; line-height:1.48; text-overflow:ellipsis; white-space:nowrap; overflow:hidden; }
.cc-feature-story svg { opacity:.7; flex:none; }
.cc-stage-actions { display:flex; align-items:center; gap:12px; margin-top:12px; }
.cc-stage-actions button { display:inline-flex; align-items:center; justify-content:center; min-height:52px; gap:9px; padding:0 23px; font-size:15px; letter-spacing:-.03em; font-weight:700; }
.cc .cc-start { background:var(--accent); color:#141316; border-radius:8px; }
.cc .cc-about, .cc .cc-like { color:#f5f4f7; font-weight:550; }
.cc .cc-like { padding:0; width:52px; }
.cc button.cc-like[aria-pressed=true] { color:#ff859d; }
.cc-arrows { position:absolute; right:12px; bottom:12px; display:flex; gap:2px; }
.cc-arrows button { width:46px; height:46px; display:grid; place-items:center; color:white; filter:drop-shadow(0 1px 3px #000b); }
.cc-lineup { margin:14px 0 26px; gap:26px; }
.cc-options { display:flex; flex:1; gap:10px; }
.cc-options button { padding:10px 0; flex:1; max-width:25%; display:flex; align-items:center; gap:13px; }
.cc-options button[aria-pressed=true] b { color:var(--accent); font-weight:750; }
.cc-options button[aria-pressed=true] b::after { content:''; display:inline-block; width:5px; height:5px; margin:0 -10px 3px 5px; border-radius:50%; background:currentColor; }
.cc-options button[aria-pressed=false] img { opacity:.76; }
.cc-options img { border-radius:50%; width:58px; height:58px; object-fit:cover; }
.cc-options span { display:grid; gap:4px; }
.cc-options b { font-size:17px; font-weight:600; }
.cc-options small { font-size:13px; color:#b7b7c4; }
.cc .cc-favs { display:flex; justify-content:center; align-items:center; gap:7px; min-height:42px; font-size:13px; color:#bfbfcb; padding:0 8px; }
.cc .cc-favs[aria-pressed=true] { color:#ff9aac; }
.cc-guide { padding:12px 0; border-top:1px solid #ffffff14; }
.cc-guide button:first-child { flex:1; display:flex; align-items:center; gap:14px; font-size:15px; color:#c2c2d1; text-align:left; padding:0; }
.cc-guide b { color:#fff; margin-right:10px; }
.cc-guide button:first-child svg { margin-left:auto; }
.cc-guide button.cc-like { width:40px; height:40px; display:grid; place-items:center; border:0; background:none; color:#bfbfcb; }
.cc-heading { margin:32px 0 18px; }
.cc-heading h1,.cc-heading h2 { margin:0; font-size:clamp(22px,2.2vw,30px); letter-spacing:-.055em; font-weight:760; }
.cc-heading small { color:#a7a7b8; }
.cc-find { display:flex; align-items:center; gap:8px; color:#b3b2b8; padding:0 4px; height:42px; }
.cc-find input { width:150px; font-size:15px; color:white; outline:none; background:transparent; border:none; }
.cc-find input:focus-visible, .cc-input textarea:focus-visible { outline:none; }
.cc-find:focus-within { box-shadow:0 2px var(--highlight); }
.cc-input form:focus-within { box-shadow:0 0 0 2px var(--highlight); }
.cc-example-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 30px; align-items:start; border-bottom:1px solid var(--line); }
.cc-example { border-top:1px solid var(--line); min-width:0; }
.cc-example summary { display:flex; align-items:center; gap:12px; min-height:74px; padding:10px 0; list-style:none; cursor:pointer; }
.cc-example summary::-webkit-details-marker { display:none; }
.cc-example summary > span { flex:1; display:grid; gap:4px; }
.cc-example summary small { font-size:12px; color:#c1bfca; }
.cc-example summary strong { font-size:15px; line-height:1.4; }
.cc-example summary svg { flex:none; color:#b8b5bf; }
.cc-example[open] summary svg { transform:rotate(180deg); }
.cc-example summary:is(:hover,:focus-visible) strong { text-decoration:underline; text-underline-offset:4px; }
.cc-example-transcript { padding:0 0 12px 50px; }
.cc-example-transcript dl { margin:0; font-size:14px; line-height:1.7; }
.cc-example-transcript dt,.cc-example-transcript dd { display:grid; gap:3px; margin:0 0 12px; }
.cc-example-transcript dt { color:#f1edf7; font-weight:650; }
.cc-example-transcript dd { color:#d6d2e0; }
.cc-example-speaker { font-size:12px; color:#bcb6c7; font-weight:650; }
.cc-example-transcript button { display:inline-flex; align-items:center; gap:6px; min-height:44px; color:var(--highlight); font-size:13px; text-decoration:underline; text-underline-offset:4px; }
.cc-news { list-style:none; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 40px; padding:0; margin:0; }
.cc-news li { display:flex; align-items:center; }
.cc-news button:first-child { flex:1; padding:17px 0; display:flex; align-items:center; gap:14px; min-width:0; }
.cc-news .cc-thumb { width:78px; height:60px; }
.cc-news em { flex:none; white-space:nowrap; font:italic 600 24px Georgia,serif; color:#aaa0bb; }
.cc-news small { font-size:12px; color:var(--highlight); }
.cc-news b { margin-top:3px; font-size:16px; font-weight:600; line-height:1.45; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow:hidden; }
.cc-news button:last-child { padding:12px; color:#bdb6c9; }
.cc-news button[aria-pressed=true] { color:var(--highlight); }
.cc-empty { margin:48px 0; padding:42px 12px; border-block:1px solid var(--line); text-align:center; color:#bab7c6; font-size:15px; }
.cc .cc-empty button { color:var(--highlight); text-decoration:underline; padding:14px; }
.cc-soon { margin-top:24px; padding:16px 0; color:#b9b4c8; font-size:14px; }
.cc-soon summary { cursor:pointer; }
.cc-soon > div { display:flex; margin-top:18px; gap:20px; }
.cc-soon span { display:grid; justify-items:center; gap:6px; font-size:12px; }
.cc .cc-ci-topic { margin-top:22px; width:100%; max-width:none; }
.cc .cc-ci-topic small { color:var(--highlight); }
.cc button.cc-go, .cc button.cc-send, .cc button.cc-save { background:var(--highlight); }
.cc .cc-list { padding:0; }
.cc-history { max-width:760px; margin:0 auto; }
.cc-history .cc-find { width:100%; gap:10px; padding:0; height:48px; }
.cc-history .cc-find input { flex:1; width:0; min-width:0; font-size:16px; }
.cc-history .cc-find button { display:grid; place-items:center; width:44px; height:44px; }
.cc-threads { list-style:none; padding:0; margin:16px 0; }
.cc-threads button { display:flex; align-items:flex-start; width:100%; gap:14px; padding:16px 0; }
.cc-threads .cc-face { width:48px; height:48px; margin-top:3px; }
.cc-thread-text { min-width:0; flex:1; display:grid; gap:4px; grid-template-columns:minmax(0,1fr); }
.cc-thread-meta { display:flex; align-items:center; gap:8px; font-size:15px; }
.cc-thread-meta em { color:#e2d6ba; font-size:12px; font-style:normal; }
.cc-thread-meta time { margin-left:auto; color:#a4a3ad; font-size:12px; font-variant-numeric:tabular-nums; }
.cc-thread-text b,.cc-thread-text > span:last-child { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cc-thread-text b { font-size:16px; font-weight:620; }
.cc-thread-text > span:last-child { font-size:14px; color:#bdbbc6; }
.cc-threads button:is(:hover,:focus-visible) b { text-decoration:underline; text-underline-offset:3px; }
.cc-cta { background:linear-gradient(transparent,#0d0e13 40%); }
.cc .cc-ci { padding-inline:0; }
.cc .cc-ci-say .cc-wave { position:static; margin:0; color:white; }
.cc-ci-head h1,.cc-room .cc-name { color:var(--accent); }
.cc-room .cc-top { background:#101017eb; backdrop-filter:blur(16px); }
.cc-room .cc-me p { background:var(--accent); }
.cc-room .cc-scene,.cc .cc-ci-topic { background:color-mix(in srgb,var(--tint) 14%,#1b1b1f); border-radius:8px; }
.cc-room .cc-tools button { min-height:42px; }
.cc-room .cc-name em { font-weight:650; }
.cc-room .cc-input textarea::placeholder { color:#a9a5bb; }
.cc-input button.cc-send { font-size:22px; }
.cc .cc-go:disabled { opacity:.5; cursor:default; }
@media (hover:hover) {
  .cc-start:hover, .cc-wave:hover { filter:brightness(1.14); }
  .cc-about:hover { text-decoration:underline; text-underline-offset:5px; }
  .cc-like:hover, .cc-favs:hover { color:#ff9aac; }
  .cc-options button:hover img { opacity:1; }
  .cc-pill button:hover { color:var(--highlight); }
  .cc-arrows button:hover svg { stroke-width:3; }
  .cc-feature-story:hover b, .cc-news button:hover b { text-decoration:underline; text-underline-offset:4px; }
}
@media (prefers-reduced-motion:no-preference) {
  .cc-stage-art img { animation:cc-arrive .48s ease-out both; }
  .cc-stage-copy h1 path { stroke-dasharray:1; animation:cc-sign .84s ease-out both; }
  .cc-stage-actions button, .cc-arrows button, .cc-wave, .cc-options img { transition:color .2s,filter .2s,opacity .2s; }
  .cc-wave[aria-pressed=true] i { animation:cc-pulse .55s ease-in-out alternate infinite; }
}
@keyframes cc-arrive { from { opacity:.4; transform:scale(1.04); } to { opacity:1; transform:none; } }
@keyframes cc-sign { from { stroke-dashoffset:1; } to { stroke-dashoffset:0; } }
@keyframes cc-pulse { from { transform:scaleY(.4); } to { transform:scaleY(1.15); } }
@media (max-width:899px) {
  .cc-col.cc-wide { padding-inline:18px; }
  .cc-news { grid-template-columns:minmax(0,1fr); }
  .cc .cc-ci .cc-cta { left:0; width:100%; }
  .cc-ci-hero { height:clamp(320px,52dvh,480px); margin-inline:-14px; }
  .cc-ci-say p { font-size:15px; }
  .cc-stage-actions button { padding:0 15px; font-size:14px; }
  .cc-stage-actions button.cc-like { padding:0; width:44px; }
  .cc-stage-copy { width:58%; }
  .cc-lineup { gap:10px; }
  .cc-options { gap:4px; }
  .cc-options button { padding:8px; gap:8px; }
  .cc-options img { width:46px; height:46px; }
  .cc .cc-favs { padding:0 10px; }
}
@media (max-width:720px) {
  .cc-col.cc-wide { padding:0 14px 40px; }
  .cc-brand { height:66px; gap:6px; }
  .cc-logo { font-size:20px; }
  .cc-logo svg { width:17px; margin-left:4px; }
  .cc-pill { gap:0; }
  .cc-pill button { min-height:38px; padding:0 10px; font-size:13px; }
  .cc-pill svg { display:none; }
  .cc-stage-cover { min-height:0; padding-top:clamp(228px,70vw,364px); margin-inline:-14px; }
  .cc .cc-stage-art { width:100%; height:80%; mask-image:linear-gradient(black 53%,transparent 98%); }
  .cc-stage-art img { object-position:50% 5%; }
  .cc-stage-art::after { background:linear-gradient(0deg,#101012 0%,#1010128c 28%,transparent 55%),radial-gradient(ellipse 150px 86px at 89% 0%,#08070ca6,transparent); }
  .cc-stage-copy { width:100%; padding:0 20px 8px; position:relative; }
  .cc-kicker { color:white; font-size:12px; gap:6px; }
  .cc-stage-copy h1 { font-size:48px; margin:8px 0 9px -2px; gap:12px; }
  .cc-stage-copy p { font-size:16px; }
  .cc .cc-wave { position:absolute; right:20px; top:17px; font-size:13px; padding:0; color:white; }
  .cc-wave span { gap:1px; }
  .cc-wave svg { display:none; }
  .cc .cc-feature-story { margin:10px 0; gap:8px; max-width:100%; min-height:42px; }
  .cc-feature-story b { font-size:14px; }
  .cc-feature-story span { font-size:12px; }
  .cc-stage-actions { margin-top:8px; gap:7px; }
  .cc-stage-actions button { font-size:13px; min-height:46px; padding:0 12px; gap:6px; }
  .cc-stage-actions .cc-start { flex:1; }
  .cc-arrows { right:4px; bottom:auto; top:4px; }
  .cc-lineup { margin:15px 0; gap:4px; }
  .cc-options button { flex-direction:column; justify-content:center; padding:6px 2px; gap:6px; border:0; }
  .cc-options img { width:clamp(42px,12vw,58px); height:clamp(42px,12vw,58px); }
  .cc-options b { font-size:13px; }
  .cc-options small { display:none; }
  .cc .cc-favs { flex-direction:column; background:transparent; padding:6px 0; min-width:16%; border:0; gap:9px; font-size:12px; }
  .cc-favs svg { width:44px; height:44px; padding:11px; }
  .cc-example-list { grid-template-columns:minmax(0,1fr); }
  .cc-example summary { min-height:63px; }
  .cc-example-transcript { padding-left:0; }
  .cc-guide { padding:9px 0; gap:4px; }
  .cc-guide b { display:block; }
  .cc-guide button:first-child { font-size:13px; gap:8px; }
  .cc-heading { margin:26px 0 10px; gap:8px; }
  .cc-heading h2 { font-size:20px; }
  .cc-find input { font-size:16px; width:78px; }
  .cc-find { padding:0 9px; gap:5px; }
  .cc-news .cc-thumb { width:64px; height:56px; }
  .cc-news button:first-child { gap:10px; }
  .cc-input { padding-inline:10px; }
  .cc-history .cc-heading { margin-top:16px; }
  .cc-history .cc-heading small { font-size:12px; }
  .cc-threads button { gap:11px; padding:13px 0; }
  .cc-threads .cc-face { width:40px; height:40px; }
  .cc-thread-meta { gap:6px; }
  .cc-thread-meta time { font-size:11px; }
  .cc-thread-text b { font-size:15px; }
}
@media(max-width:365px) {
  .cc-pill button { padding:0 6px; }
  .cc-stage-copy { padding-inline:16px; }
  .cc-stage-copy h1 { font-size:40px; }
  .cc-stage-actions button { padding-inline:8px; font-size:12px; }
  .cc-heading h2 { font-size:17px; }
  .cc-news em { font-size:18px; }
  .cc-news .cc-thumb { width:44px; height:46px; }
}
`;

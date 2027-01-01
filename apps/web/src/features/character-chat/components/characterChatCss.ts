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
.cc-profile-notes,.cc-profile-sample,.cc-other-profiles { margin-top:23px; padding-top:18px; border-top:1px solid var(--line); }
.cc-profile-notes h2,.cc-profile-sample h2,.cc-other-profiles h2 { margin:0 0 10px; font-size:18px; letter-spacing:-.035em; }
.cc-profile-notes p,.cc-profile-sample dl { margin:0; font-size:15px; line-height:1.7; }
.cc-profile-notes p,.cc-profile-sample dd { color:#d7d4df; }
.cc-profile-notes ul,.cc-other-profiles ul { list-style:none; padding:0; margin:10px 0 0; display:flex; flex-wrap:wrap; gap:5px 13px; }
.cc-profile-notes li { color:var(--accent); font-size:13px; }
.cc-profile-sample dt { font-weight:700; }
.cc-profile-sample dd { margin:7px 0 0; padding-left:13px; border-left:2px solid var(--accent); }
.cc-other-profiles li { flex:1 1 91px; }
.cc-other-profiles li button { width:100%; min-height:52px; display:flex; align-items:center; gap:6px; padding:0; }
.cc-other-profiles li span { display:grid; gap:2px; }
.cc-other-profiles li b { font-size:13px; }
.cc-other-profiles li small { font-size:11px; color:#b8b4c4; }
.cc-other-profiles li svg { margin-left:auto; flex:none; color:#aaa5b4; }
.cc-other-profiles li button:is(:hover,:focus-visible) b { text-decoration:underline; text-underline-offset:3px; }
.cc-who { display: flex; align-items: center; gap: 10px; min-width: 0; padding: 0 4px; }
.cc-who span { display: flex; flex-direction: column; min-width: 0; }
.cc-top .cc-who b { padding: 0; text-align: left; font-size: 14.5px; }
.cc-who small { font-size: 11.5px; color: #aaaabd; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.cc-p-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center top; }
.cc-p-small { object-fit: contain; object-position: center 30%; padding: 18% 14% 40%; }
.cc-top { position: sticky; top: 0; z-index: 5; display: grid; grid-template-columns: 40px minmax(0,1fr) auto; align-items: center; height: 54px; background: rgba(12,11,10,.94); border-bottom: 1px solid rgba(241,236,226,.08); }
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
.cc-room-top { grid-template-columns:44px minmax(0,1fr) auto auto; flex:none; height:64px; }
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
.cc-picked { display:block; margin:2px 0 6px; font-size:12.5px; font-weight:650; }
.cc-login-footer .cc-sug { flex:1 0 100%; margin:0; max-height:none; }
.cc-login-footer .cc-notice { flex:1 0 100%; font-size:11.5px; }
.cc-stage-copy h1 small { font-size:.42em; font-weight:750; letter-spacing:-.045em; white-space:nowrap; }
.cc-picks { list-style:none; margin:0; padding:0; }
.cc-picks li { padding:14px 0 6px; border-top:1px solid var(--line); }
.cc-pick-title { display:inline-block; color:var(--talk-muted,#cecad5); font-size:13.5px; font-weight:600; line-height:1.5; text-decoration:none; word-break:keep-all; }
.cc-pick-title svg { display:inline; vertical-align:-2px; }
.cc-pick-title:hover { text-decoration:underline; text-underline-offset:4px; }
.cc .cc-pick-line { display:block; width:100%; margin-top:5px; padding:0; text-align:left; font-size:18px; font-weight:700; line-height:1.55; letter-spacing:-.035em; word-break:keep-all; }
.cc .cc-pick-line:hover { text-decoration:underline; text-underline-offset:5px; text-decoration-thickness:1px; }
.cc-notice { font-size:11px; color:#aeaabb; margin:8px 0 0; text-align:center; }
.cc-retry { display:flex; align-items:center; gap:6px; }
.cc-retry a { text-decoration:underline; }
.cc .cc-cancel-reply { min-height:44px; padding:0 6px; color:#c7bfce; font-size:13px; text-decoration:underline; text-underline-offset:3px; }
.cc-input textarea[aria-invalid=true] + small { color:#ff97aa; }
.cc { --accent:#d7b7ff; --tint:#38234f; --highlight:var(--accent); --line:#ffffff1c; overflow-wrap:anywhere; letter-spacing:-.025em; }
.cc * { box-sizing:border-box; }
.cc :focus-visible { outline:2px solid var(--highlight); outline-offset:3px; }
.cc .cc-back { font-size:28px; text-align:center; padding:0; }
.cc-col.cc-wide { width:min(1216px,100%); padding:0 32px 54px; }
.cc-brand, .cc-heading, .cc-lineup { display:flex; justify-content:space-between; align-items:center; gap:16px; }
.cc-brand { height:86px; }
.cc-logo { font:italic 1000 27px/1 Arial,sans-serif; color:white; text-decoration:none; display:flex; align-items:center; letter-spacing:-.07em; }
.cc-logo em { font:inherit; color:var(--highlight); margin-left:5px; }
.cc-logo svg { color:var(--highlight); margin:-5px 0 0 6px; rotate:-12deg; }
.cc-pill { display:flex; align-items:center; gap:4px; }
.cc .cc-login-link { display:inline-flex; align-items:center; justify-content:center; white-space:nowrap; min-height:44px; margin-left:6px; padding:0 10px; color:var(--highlight); font-size:14px; font-weight:700; text-underline-offset:4px; }
.cc .cc-login-link:hover { text-decoration:underline; }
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
.cc-ai { display:inline-block; vertical-align:middle; padding:3px 7px; border:1px solid currentColor; border-radius:6px; font-size:11.5px; font-style:normal; font-weight:700; line-height:1.2; letter-spacing:0; white-space:nowrap; }
.cc .cc-ai-note { display:block; margin-top:8px; font-size:13px; line-height:1.5; opacity:.85; }
.cc-kicker { display:flex; align-items:center; gap:10px; font-size:14px; color:#c5c3c9; font-weight:550; }
.cc-kicker i { width:3px; height:3px; background:currentColor; border-radius:50%; }
.cc-stage-copy h1 { margin:18px 0 14px -4px; font-size:clamp(62px,5.8vw,84px); line-height:1.05; font-weight:850; letter-spacing:-.08em; color:#fff; display:flex; align-items:center; gap:18px; }
.cc-stage-copy h1 svg { width:1.95em; height:auto; color:var(--accent); transform:rotate(-10deg); }
.cc-stage-copy p { font-weight:550; font-size:clamp(19px,1.75vw,25px); letter-spacing:-.045em; margin:0; line-height:1.45; }
.cc .cc-wave { display:inline-flex; align-items:center; height:44px; margin-top:5px; padding:0 8px 0 0; gap:9px; color:var(--accent); font-weight:600; font-size:13px; }
.cc-wave span { display:flex; align-items:center; gap:2px; }
.cc-wave i { width:2px; background:currentColor; border-radius:3px; }
.cc-stage-actions { display:flex; align-items:center; gap:12px; margin-top:12px; }
.cc-stage-actions :is(button,a) { display:inline-flex; align-items:center; justify-content:center; min-height:52px; gap:9px; padding:0 23px; font-size:15px; letter-spacing:-.03em; font-weight:700; }
.cc .cc-start { background:var(--accent); color:#141316; border-radius:8px; text-decoration:none; }
.cc .cc-about, .cc .cc-like { color:#f5f4f7; font-weight:550; }
.cc .cc-like { padding:0; width:52px; }
.cc button.cc-like[aria-pressed=true] { color:#ff859d; }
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
.cc-heading { margin:32px 0 18px; }
.cc-heading h1,.cc-heading h2 { margin:0; font-size:clamp(22px,2.2vw,30px); letter-spacing:-.055em; font-weight:760; }
.cc-heading small { color:#a7a7b8; }
.cc-find { display:flex; align-items:center; gap:8px; color:#b3b2b8; padding:0 4px; height:42px; }
.cc-find input { width:150px; font-size:15px; color:white; outline:none; background:transparent; border:none; }
.cc-find input:focus-visible, .cc-input textarea:focus-visible { outline:none; }
.cc-find:focus-within { box-shadow:0 2px var(--highlight); }
.cc-input form:focus-within { box-shadow:0 0 0 2px var(--highlight); }
.cc-home-start { display:grid; grid-template-columns:minmax(0,1.2fr) minmax(0,1fr); gap:clamp(26px,5vw,68px); margin:18px 0 31px; align-items:start; }
.cc-home-start-single { grid-template-columns:minmax(0,760px); justify-content:center; }
.cc-briefing h2 { margin:0 0 12px; font-size:clamp(25px,3vw,34px); font-weight:730; letter-spacing:-.055em; }
.cc-briefing-story { border-top:1px solid var(--line); padding-top:13px; }
.cc-briefing-byline { margin:0 0 6px; color:var(--briefing-accent); font-size:12px; font-weight:650; }
.cc-briefing-byline time { color:#b8b4c4; font-weight:400; }
.cc-briefing-story h3 { margin:0 0 6px; font-size:clamp(18px,2vw,25px); line-height:1.42; letter-spacing:-.035em; }
.cc-briefing-summary { margin:0 0 7px; font-size:14px; line-height:1.65; color:#cecad5; }
.cc-briefing-actions { display:flex; align-items:center; flex-wrap:wrap; gap:0 13px; }
.cc .cc-briefing-actions button { display:inline-flex; align-items:center; gap:4px; min-height:44px; font-size:13px; font-weight:650; }
.cc-briefing-actions button:hover { text-decoration:underline; text-underline-offset:4px; }
.cc .cc-briefing-actions .cc-briefing-play { padding:0 11px; border-radius:7px; background:var(--briefing-accent); color:#15131b; }
.cc .cc-briefing-play:disabled { opacity:.7; }
.cc-briefing-audio { flex:1 0 100%; padding-top:4px; min-width:0; }
.cc-briefing-audio audio { display:block; width:100%; }
.cc-briefing-audio summary { min-height:34px; padding:8px 0; cursor:pointer; color:#d4cddc; font-size:13px; }
.cc-briefing-audio details div { white-space:pre-line; color:#d4cddc; font-size:13px; line-height:1.7; max-height:280px; overflow:auto; padding:0 5px; }
.cc-briefing-message { color:#c0bacb; font-size:13px; }
@media (max-width:830px) {
  .cc-home-start { grid-template-columns:minmax(0,1fr); gap:23px; margin-top:9px; }
}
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
.cc-empty { margin:48px 0; padding:42px 12px; border-block:1px solid var(--line); text-align:center; color:#bab7c6; font-size:15px; }
.cc .cc-empty button { color:var(--highlight); text-decoration:underline; padding:14px; }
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
.cc-login-footer { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px 16px; padding-block:14px max(14px,env(safe-area-inset-bottom)); }
.cc-login-footer p { margin:0; font-size:14px; color:#c5c0cd; }
.cc-login-footer a { display:inline-flex; justify-content:center; align-items:center; min-height:44px; padding:0 15px; border-radius:8px; color:#141316; background:var(--accent); font-size:14px; font-weight:700; text-decoration:none; }
.cc-room .cc-input textarea::placeholder { color:#a9a5bb; }
.cc-input button.cc-send { font-size:22px; }
.cc .cc-go:disabled { opacity:.5; cursor:default; }
@media (hover:hover) {
  .cc-start:hover, .cc-wave:hover { filter:brightness(1.14); }
  .cc-about:hover { text-decoration:underline; text-underline-offset:5px; }
  .cc-like:hover { color:#ff9aac; }
  .cc-options button:hover img { opacity:1; }
  .cc-pill button:hover { color:var(--highlight); }
}
@media (prefers-reduced-motion:no-preference) {
  .cc-stage-art img { animation:cc-arrive .48s ease-out both; }
  .cc-stage-copy h1 path { stroke-dasharray:1; animation:cc-sign .84s ease-out both; }
  .cc-stage-actions :is(button,a), .cc-wave, .cc-options img { transition:color .2s,filter .2s,opacity .2s; }
  .cc-wave[aria-pressed=true] i { animation:cc-pulse .55s ease-in-out alternate infinite; }
}
@keyframes cc-arrive { from { opacity:.4; transform:scale(1.04); } to { opacity:1; transform:none; } }
@keyframes cc-sign { from { stroke-dashoffset:1; } to { stroke-dashoffset:0; } }
@keyframes cc-pulse { from { transform:scaleY(.4); } to { transform:scaleY(1.15); } }
@media (max-width:899px) {
  .cc-col.cc-wide { padding-inline:18px; }
  .cc .cc-ci .cc-cta { left:0; width:100%; }
  .cc-ci-hero { height:clamp(275px,38dvh,390px); margin-inline:-14px; }
  .cc-ci-say p { font-size:15px; }
  .cc-stage-actions :is(button,a) { padding:0 15px; font-size:14px; }
  .cc-stage-actions button.cc-like { padding:0; width:44px; }
  .cc-stage-copy { width:58%; }
  .cc-lineup { gap:10px; }
  .cc-options { gap:4px; }
  .cc-options button { padding:8px; gap:8px; }
  .cc-options img { width:46px; height:46px; }
}
@media (max-width:720px) {
  .cc-col.cc-wide { padding:0 14px 40px; }
  .cc-brand { height:66px; gap:6px; }
  .cc-logo { font-size:20px; }
  .cc-logo svg { width:17px; margin-left:4px; }
  .cc-pill { gap:0; }
  .cc-pill button { min-height:38px; padding:0 10px; font-size:13px; }
  .cc-pill svg { display:none; }
  .cc .cc-login-link { margin-left:2px; padding:0 6px; font-size:13px; }
  .cc-login-footer a { flex:1 1 auto; }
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
  .cc-stage-actions { margin-top:8px; gap:7px; }
  .cc-stage-actions :is(button,a) { font-size:13px; min-height:46px; padding:0 12px; gap:6px; }
  .cc-stage-actions .cc-start { flex:1; }
  .cc-lineup { margin:15px 0; gap:4px; }
  .cc-options button { flex-direction:column; justify-content:center; padding:6px 2px; gap:6px; border:0; }
  .cc-options img { width:clamp(42px,12vw,58px); height:clamp(42px,12vw,58px); }
  .cc-options b { font-size:13px; }
  .cc-options small { display:none; }
  .cc-example-list { grid-template-columns:minmax(0,1fr); }
  .cc-example summary { min-height:63px; }
  .cc-example-transcript { padding-left:0; }
  .cc-heading { margin:26px 0 10px; gap:8px; }
  .cc-heading h2 { font-size:20px; }
  .cc-find input { font-size:16px; width:78px; }
  .cc-find { padding:0 9px; gap:5px; }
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
  .cc-stage-actions :is(button,a) { padding-inline:8px; font-size:12px; }
  .cc-heading h2 { font-size:17px; }
}

.cc-talk {
  --talk-bg:#201729;
  --talk-surface:#31243b;
  --talk-text:#fff3f6;
  --talk-muted:#d8c5d7;
  --talk-strong:#1d1428;
  --talk-pressed:#47334f;
  --line:#ffffff23;
  --highlight:#ffb1c7;
  --talk-font:var(--font-sans,'Pretendard',sans-serif);
  color-scheme:dark;
  overflow-x:clip;
  background:var(--talk-bg);
  color:var(--talk-text);
}
.cc-talk .cc-brand { height:68px; }
.cc-brand-start { display:flex; align-items:center; gap:16px; }
.cc-talk .cc-lens-home {
  display:inline-flex; align-items:center; justify-content:center; gap:6px;
  min-height:44px; padding:0 12px; border:1px solid var(--line); border-radius:999px;
  color:var(--talk-text); background:var(--talk-bg); text-decoration:none;
  font:650 14px/1 var(--talk-font); white-space:nowrap;
}
.cc-talk .cc-lens-home:hover { background:var(--talk-pressed); color:var(--highlight); }
.cc-talk .cc-lens-home:focus-visible { outline:2px solid var(--highlight); outline-offset:2px; }
.cc-talk :is(.cc-ci-hero,.cc-story-hero) .cc-lens-home { position:absolute; top:12px; right:12px; z-index:2; }
.cc-top .cc-lens-home { margin-right:8px; }
@media (max-width:520px) {
  .cc-talk .cc-lens-home { font-size:13px; padding-inline:9px; gap:4px; }
  .cc-top .cc-lens-home svg { display:none; }
  .cc .cc-alternate { padding-inline:6px; }
  .cc-talk .cc-brand { flex-wrap:wrap; height:auto; gap:0; padding:8px 0 4px; }
  .cc-brand-start { width:100%; justify-content:space-between; flex-direction:row-reverse; }
  .cc-brand .cc-nav { width:100%; }
  .cc-brand .cc-pill { justify-content:space-between; }
}
.cc-talk .cc-logo { gap:7px; color:var(--talk-text); font:italic 900 27px/1 var(--talk-font); letter-spacing:-.07em; white-space:nowrap; }
.cc-talk .cc-logo em { margin:0; font:inherit; letter-spacing:inherit; }
.cc-talk .cc-pill button { min-height:44px; color:var(--talk-muted); }
.cc-talk .cc-pill button[aria-current=page] { color:var(--talk-text); text-decoration:underline; text-decoration-color:var(--highlight); text-decoration-thickness:2px; text-underline-offset:7px; }
.cc-talk .cc-home-start { gap:clamp(28px,4vw,52px); margin:28px 0 32px; }
.cc-talk .cc-home-start-single { justify-content:start; }
.cc-talk .cc-briefing h2,.cc-talk .cc-scene-invite h2,.cc-talk .cc-heading :is(h1,h2) {
  font-family:var(--talk-font); font-weight:850; letter-spacing:-.045em; line-height:1.35;
}
.cc-talk .cc-briefing h2,.cc-talk .cc-scene-invite h2 { margin-bottom:16px; font-size:clamp(24px,3vw,34px); }
.cc-talk .cc-briefing-story { padding-top:8px; border-top:0; }
.cc-talk .cc-briefing-byline { color:color-mix(in srgb,var(--briefing-accent) 42%,var(--talk-text)); font-size:13px; }
.cc-talk .cc-briefing-byline time,.cc-talk .cc-briefing-message { color:var(--talk-muted); }
.cc-talk .cc-briefing-story h3 { font:800 clamp(20px,2.3vw,29px)/1.42 var(--talk-font); letter-spacing:-.05em; margin-bottom:7px; }
.cc-talk .cc-briefing-summary { font-size:15px; color:var(--talk-muted); }
.cc-talk .cc-briefing-actions { gap:0 16px; }
.cc-talk .cc-briefing-actions .cc-briefing-play { padding-inline:0; border-radius:0; background:none; color:var(--highlight); }
.cc-talk .cc-briefing-audio :is(summary,details div) { color:var(--talk-muted); }
.cc-talk .cc-home-start:not(.cc-home-start-single) .cc-briefing { padding-left:clamp(24px,3vw,40px); border-left:1px solid var(--line); }
.cc-talk .cc-room .cc-input textarea::placeholder { color:var(--talk-muted); opacity:1; }
.cc-talk .cc-example :is(summary small,.cc-example-editor) { color:color-mix(in srgb,var(--example-accent) 32%,var(--talk-text)); }
.cc-talk .cc-example :is(summary svg,.cc-example-speaker,.cc-example-transcript dd) { color:var(--talk-muted); }
.cc-talk .cc-example-transcript dt { color:var(--talk-text); }
.cc-talk .cc-example-transcript button { color:var(--highlight); }
.cc-talk .cc-heading small,.cc-talk .cc-find,.cc-talk .cc-threads .cc-thread-text :is(em,time,span),.cc-talk :is(.cc-empty,.cc-deck) { color:var(--talk-muted); }
.cc-talk .cc-find input { color:var(--talk-text); }
.cc-talk button.cc-card { background:var(--talk-surface); border-radius:6px; }
.cc-talk button.cc-card:is(:hover,:focus-visible) { background:var(--talk-pressed); }
.cc-talk .cc-stage-cover {
  --scene-gutter:max(24px,calc((100% - 1152px) / 2));
  margin:0 calc(50% - 50vw);
  min-height:clamp(405px,38vw,475px);
  background:var(--talk-bg);
  color:var(--talk-text);
}
.cc-talk .cc-stage-copy {
  position:relative; z-index:2; box-sizing:content-box; width:min(46%,545px);
  padding:76px 0 36px var(--scene-gutter);
}
.cc-talk .cc-stage-copy h1 { font-size:clamp(55px,6.4vw,93px); font-weight:900; }
.cc-talk .cc-stage-copy h1 svg { color:var(--highlight); }
.cc-talk .cc-stage-cover .cc-start { background:var(--highlight); color:var(--talk-strong); }
.cc-talk .cc-stage-cover .cc-wave { color:var(--highlight); }
.cc-talk .cc-stage-cover .cc-stage-art { width:100%; height:100%; mask-image:none; }
.cc-talk .cc-stage-art img { object-position:50% 32%; }
.cc-talk .cc-stage-art::after {
  background:linear-gradient(90deg,#141426e8,#141426a0 30%,transparent 68%),
    linear-gradient(0deg,var(--talk-bg),transparent 36%);
}
.cc-talk .cc-stage-cover[data-illustrated=false] .cc-stage-art img {
  width:70%; margin-left:auto; object-position:50% 24%;
}
.cc-talk .cc-stage-cover[data-illustrated=false] .cc-stage-art::after {
  background:linear-gradient(90deg,var(--talk-bg) 30%,transparent 62%),
    linear-gradient(0deg,var(--talk-bg),transparent 36%);
}
.cc-talk .cc-stage-cover .cc-scene-options { left:var(--scene-gutter); }
.cc-scene-greeting { position:absolute; z-index:3; right:var(--scene-gutter); bottom:88px; }
.cc-talk .cc-stage-cover .cc-scene-greeting .cc-wave {
  position:relative; inset:auto; padding:0 14px; margin:0;
  background:#19162ee8; color:#fff6fa; border-radius:20px;
  box-shadow:0 3px 14px #15142673;
}
.cc-talk .cc-scene-greeting .cc-wave svg { display:block; color:var(--highlight); }
.cc-talk .cc-stage-cover .cc-scene-greeting .cc-wave[aria-pressed=true] {
  background:var(--highlight); color:var(--talk-strong);
}
.cc-talk .cc-scene-greeting .cc-wave[aria-pressed=true] svg { color:inherit; }
.cc-scene-caption {
  position:absolute; right:0; bottom:calc(100% + 10px); width:max-content; max-width:min(260px,72vw);
  margin:0; padding:10px 14px; border-radius:12px 12px 3px 12px;
  background:#fcf1f7; color:#271d32; font-size:14px; line-height:1.55;
}
@media (pointer:fine) and (prefers-reduced-motion:no-preference) {
  .cc-stage-cover[data-illustrated=true] .cc-stage-art img {
    scale:1.05; transition:translate .33s ease-out;
  }
  .cc-stage-cover[data-illustrated=true] .cc-scene-effects { transition:translate .26s ease-out; }
  .cc-stage-cover[data-illustrated=true][data-paused=false] .cc-stage-art img {
    translate:var(--scene-x,0px) var(--scene-y,0px);
  }
  .cc-stage-cover[data-illustrated=true][data-paused=false] .cc-scene-effects {
    translate:calc(var(--scene-x,0px) * -1.6) calc(var(--scene-y,0px) * -1.6);
  }
}
.cc-talk .cc-lineup { margin:4px 0 0; border-bottom:1px solid var(--line); padding:0 0 12px; }
.cc-talk .cc-options { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; }
.cc-talk .cc-options button { justify-content:center; max-width:none; min-height:52px; border-radius:8px; }
.cc-talk .cc-options button[aria-pressed=true] { background:var(--talk-surface); }
.cc-talk .cc-options button[aria-pressed=true] b::after { display:none; }
.cc-talk .cc-options img { width:46px; height:46px; }
.cc-home-links {
  display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:start; gap:10px;
  border-top:1px solid var(--line); color:var(--talk-muted);
}
.cc-example-more > summary,.cc .cc-home-guide {
  display:flex; width:fit-content; align-items:center; gap:8px; min-height:44px; padding:0 5px;
  font-size:14px; font-weight:650; cursor:pointer;
}
.cc-example-more > summary { list-style:none; }
.cc-example-more > summary::-webkit-details-marker { display:none; }
.cc-example-more[open] > summary svg { transform:rotate(180deg); }
.cc-home-links :is(.cc-example-more > summary,.cc-home-guide):hover { color:var(--highlight); }
.cc-scene-invite { min-width:0; }
.cc-scene-invite h2 { margin:0; scroll-margin-top:24px; }
.cc-scene-opening { font-size:15px; color:var(--talk-muted); line-height:1.5; margin:0 0 14px; }
.cc-scene-choices { display:grid; gap:8px; }
.cc .cc-scene-choices button {
  display:flex; align-items:center; justify-content:space-between; gap:12px;
  width:100%; min-height:54px; padding:10px 15px; border:1px solid transparent;
  border-radius:8px; background:var(--talk-surface); color:var(--talk-text); font-size:15px; line-height:1.45;
}
.cc-scene-choices button svg { color:var(--highlight); flex:none; }
.cc .cc-scene-choices button[aria-pressed=true] {
  border-color:var(--highlight); background:var(--talk-pressed);
}
.cc .cc-scene-choices button:is(:hover,:focus-visible):not([aria-pressed=true]) { border-color:var(--line); }
.cc-scene-preview { display:flex; align-items:flex-start; gap:9px; }
.cc-scene-preview .cc-face { flex:none; margin-top:14px; }
.cc-scene-preview p {
  width:fit-content; max-width:58ch; margin:12px 0 1px; padding:11px 14px;
  border-radius:3px 10px 10px; background:var(--talk-surface); font-size:15px; line-height:1.65;
}
.cc .cc-scene-continue {
  display:inline-flex; align-items:center; gap:6px; min-height:44px; padding-inline:4px;
  margin-left:45px; color:var(--highlight); font-size:14px; font-weight:700;
}
.cc .cc-scene-continue:hover { text-decoration:underline; text-underline-offset:4px; }

.cc-scene-options { position:absolute; z-index:4; top:16px; left:clamp(20px,4.2vw,56px); display:flex; gap:8px; }
.cc .cc-scene-options button {
  display:inline-flex; align-items:center; justify-content:center; gap:6px; min-height:44px; padding:0 12px;
  background:#20162c; color:#fbeef9; border-radius:7px; font-size:13px; font-weight:650;
}
.cc .cc-scene-options button[aria-pressed=true] { background:var(--highlight); color:var(--talk-strong); font-weight:800; }
.cc .cc-scene-options .cc-scene-pause { min-width:44px; padding:0; }
.cc-scene-effects { position:absolute; inset:0; overflow:hidden; z-index:1; pointer-events:none; }
.cc-scene-effects i {
  position:absolute; left:var(--particle-x); top:var(--particle-y); width:var(--particle-size);
  height:calc(var(--particle-size) * .67); background:#ffc0d1; border-radius:70% 18% 65% 45%;
  opacity:.76; transform:rotate(28deg);
  animation:cc-petal-drift var(--particle-speed) var(--particle-delay) linear infinite;
}
.cc-talk[data-scene='winter'] {
  --talk-bg:#151e35;
  --talk-surface:#202e4d;
  --talk-text:#eef5ff;
  --talk-muted:#c6d3ea;
  --talk-strong:#12213c;
  --talk-pressed:#334569;
  --highlight:#abddfa;
}
.cc-talk[data-scene='winter'] .cc-scene-effects i {
  height:var(--particle-size); background:#f1f9ff; border-radius:50%;
  scale:.63; animation-name:cc-snow-drift;
}
.cc-scene-effects[data-paused=true] i { animation-play-state:paused; }
@keyframes cc-petal-drift {
  0% { transform:translate(-22px,-78px) rotate(5deg); opacity:0; }
  18%,83% { opacity:.8; }
  100% { transform:translate(var(--particle-drift),136px) rotate(225deg); opacity:0; }
}
@keyframes cc-snow-drift {
  0% { transform:translate(-10px,-82px); opacity:0; }
  15%,85% { opacity:.82; }
  100% { transform:translate(calc(var(--particle-drift) / 2),155px); opacity:0; }
}
@media (prefers-reduced-motion:reduce) {
  .cc-talk[data-scene] .cc-scene-effects i { animation:none; }
  .cc .cc-scene-options .cc-scene-pause { display:none; }
}
.cc-talk .cc-options button[aria-pressed=true] b { color:color-mix(in srgb,var(--accent) 32%,var(--talk-text)); }
.cc-talk .cc-options small { color:var(--talk-muted); }
.cc-talk .cc-room .cc-top { background:var(--talk-bg); border-color:var(--line); backdrop-filter:none; }
.cc-talk .cc-room :is(.cc-scene,.cc-input form) { background:var(--talk-surface); border-radius:8px; }
.cc-talk .cc-room :is(.cc-scene button,.cc-scene span,.cc-msg.cc-ed p) { color:var(--talk-text); }
.cc-talk .cc-room :is(.cc-scene b,.cc-name) { color:color-mix(in srgb,var(--accent) 54%,var(--talk-text)); }
.cc-talk .cc-room .cc-msg p { font-size:15.5px; line-height:1.72; border-radius:8px; }
.cc-talk .cc-room .cc-msg.cc-ed p { background:var(--talk-surface); }
.cc-talk .cc-room .cc-me p { background:color-mix(in srgb,var(--highlight) 25%,var(--talk-surface)); color:var(--talk-text); }
.cc-talk .cc-room :is(.cc-who small,.cc-msg small,.cc-input form small,.cc-notice,.cc-login-footer p,.cc-cancel-reply,.cc-switch small) { color:var(--talk-muted); }
.cc-talk .cc-room :is(.cc-sit button,.cc-sug button) { background:var(--talk-pressed); }
.cc-talk .cc-room :is(.cc-send,.cc-login-footer a) { background:var(--highlight); color:var(--talk-strong) !important; }
.cc-talk .cc-room .cc-ev { gap:6px; padding:8px 0 1px; color:var(--talk-muted); font-size:13px; }
.cc-talk .cc-room .cc-ev a { color:var(--highlight); text-underline-offset:3px; }
.cc-talk .cc-room .cc-ev-title { color:var(--talk-muted); font-size:12px; font-weight:700; }
.cc-talk .cc-room .cc-input textarea[aria-invalid=true] + small { color:var(--highlight); }

@media (max-width:830px) {
  .cc-talk .cc-home-start { gap:20px; margin-top:22px; }
  .cc-talk .cc-home-start:not(.cc-home-start-single) .cc-briefing { padding:20px 0 0; border:0; border-top:1px solid var(--line); }
}
@media (max-width:720px) {
  .cc-talk .cc-brand { min-height:60px; height:auto; }
  .cc-talk .cc-logo { gap:5px; font-size:21px; }
  .cc-talk .cc-logo em { font-size:13px; }
  .cc-talk .cc-stage-cover {
    --scene-gutter:14px;
    min-height:0;
    padding-top:clamp(184px,56vw,330px);
  }
  .cc-talk .cc-stage-copy { box-sizing:border-box; width:100%; padding:7px var(--scene-gutter) 13px; }
  .cc-talk .cc-stage-copy h1 { font-size:clamp(42px,12vw,59px); }
  .cc-talk .cc-stage-cover .cc-stage-art img { object-position:81% 28%; }
  .cc-talk .cc-stage-cover[data-illustrated=false] .cc-stage-art img {
    width:100%; object-position:49% 20%;
  }
  .cc-talk .cc-stage-cover .cc-stage-art::after,
  .cc-talk .cc-stage-cover[data-illustrated=false] .cc-stage-art::after {
    background:linear-gradient(0deg,var(--talk-bg) 1%,#141426e8 25%,#14142632 57%,transparent 83%);
  }
  .cc-scene-greeting { top:clamp(135px,43vw,265px); bottom:auto; }
  .cc-scene-caption { top:calc(100% + 7px); bottom:auto; max-width:min(230px,70vw); font-size:13px; }
  .cc-talk .cc-stage-cover:has(.cc-scene-caption) { padding-top:calc(clamp(184px,56vw,330px) + 88px); }
  .cc-talk .cc-wave { right:12px; top:16px; }
  .cc-scene-options { top:9px; left:10px; gap:5px; }
  .cc .cc-scene-options button { padding-inline:8px; font-size:12px; }
  .cc-talk .cc-sug button { min-height:44px; }
}
@media (max-width:600px) {
  .cc-talk .cc-lineup { padding-bottom:9px; }
  .cc-talk .cc-options { gap:4px; }
  .cc-talk .cc-options img { width:36px; height:36px; }
  .cc-talk .cc-briefing-actions { gap:0 10px; }
  .cc-talk .cc-briefing-actions button { font-size:12.5px; }
}
`;

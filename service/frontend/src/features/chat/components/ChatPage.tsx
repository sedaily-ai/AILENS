'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DEMO_REPLIES } from '../data/demoReplies';
import { demoChatClient, type ChatClient } from '../api/chatClient';
import { GLANCES, MOMENTS } from '@ailens/domain';
import { EvidenceTray } from './EvidenceTray';
import { ReportCard } from './ReportCard';
import { buildReport, evidenceKey } from '../lib/report';
import type { DemoEvidence } from '../data/demoReplies';
import { buildVoteHistory, parseVoteSeed, VOTE_HISTORY_IDS, type Chart, type Msg, type VoteSeed } from '../lib/voteHistory';
import { recordOnboardingChoice } from '@/shared/lib/api/onboardingApi';
import { getVoterId } from '@/shared/lib/device/voterId';
import { saveChoice } from '@/shared/lib/onboardingStorage';

const INK = '#2b2823';
const PAPER = '#f3f2ee';
const RULE = '#d3d0c6';
const SOFT = '#6b665c';
const FAINT = '#8f897d';

const DATE_LABEL = '기준일 2026.12.16';

// 사람 점 20개 = 100명 중 몇 명인지. 홈 투표판의 인포그래픽을 대화에서도 같은 모양으로 보여 준다.
function PeopleDots({ pct }: { pct: number }) {
  const lit = Math.max(pct > 0 ? 1 : 0, Math.round(pct / 5));
  return (
    <div className="cp-dots" aria-hidden>
      {Array.from({ length: 20 }, (_, i) => (
        <svg key={i} viewBox="0 0 16 24" width="14" height="21" className={i < lit ? 'on' : ''}>
          <circle cx="8" cy="6" r="4" />
          <path d="M1.5 23v-6a6.5 6.5 0 0 1 13 0v6z" />
        </svg>
      ))}
    </div>
  );
}

const MOMENT_COLORS = ['#ffd9a8', '#9fd0ff', '#ffb09c', '#2a3a70'];

// 홈 투표판의 그림을 대화에서도 — 시간대는 도넛(고른 시간대를 키움), 형태는 비율 카드 4장(고른 형태를 강조).
function ChartView({ chart }: { chart: Chart }) {
  const total = chart.values.reduce((a, b) => a + b, 0) || 1;
  if (chart.kind === 'moments') {
    const R = 40;
    const C = 2 * Math.PI * R;
    return (
      <div className="cp-donut">
        <svg viewBox="0 0 100 100" width="132" height="132" aria-hidden>
          {chart.values.map((v, i) => {
            const len = (v / total) * C;
            const acc = (chart.values.slice(0, i).reduce((a, b) => a + b, 0) / total) * C;
            return (
              <circle
                key={i}
                cx="50" cy="50" r={R} fill="none"
                stroke={MOMENT_COLORS[i]} strokeWidth={i === chart.active ? 17 : 11}
                strokeDasharray={`${Math.max(len - 1, 0)} ${C}`} strokeDashoffset={-acc}
                transform="rotate(-90 50 50)" opacity={i === chart.active ? 1 : 0.7}
              />
            );
          })}
          <text x="50" y="47" textAnchor="middle" fontSize="7" fill="#6b665c">{chart.labels[chart.active]}</text>
          <text x="50" y="60" textAnchor="middle" fontSize="13" fontWeight="800" fill="#2b2823">{chart.values[chart.active]}%</text>
        </svg>
        <ul className="cp-legend">
          {chart.labels.map((l, i) => (
            <li key={l} className={i === chart.active ? 'on' : ''}>
              <i style={{ background: MOMENT_COLORS[i] }} />{l}<b>{chart.values[i]}%</b>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className="cp-opts">
      {chart.labels.map((l, i) => (
        <div key={l} className={i === chart.active ? 'on' : ''}>
          <span>{l}</span>
          <b>{chart.values[i]}%</b>
          <em style={{ width: `${chart.values[i]}%` }} />
        </div>
      ))}
    </div>
  );
}

function introMessage(): Msg {
  return { id: 0, role: 'ai', text: DEMO_REPLIES.intro.text, reply: DEMO_REPLIES.intro };
}

// 하늘 배경을 시간대에 맞춰 바꾸고 이 기기에 기억시킨다(홈 SkySync와 같은 저장 키).
function applySky(momentId: string) {
  document.documentElement.dataset.sky = momentId;
  try {
    window.localStorage.setItem('lens-sky', momentId);
  } catch {
    // 저장소 접근 불가 — 이 화면에서만 적용된다.
  }
}

export function ChatPage({ client = demoChatClient, renderChart }: { client?: ChatClient; /** 홈 투표판과 같은 그림으로 통계를 그리는 렌더러(app 계층이 주입). 없으면 간단한 기본 그림을 쓴다. */ renderChart?: (chart: Chart, onPick: (index: number) => void) => ReactNode }) {
  const [msgs, setMsgs] = useState<Msg[]>(() => [introMessage()]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const nextId = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs, busy]);

  const ask = (text: string, replyId?: string) => {
    if (busy) return;
    const userId = nextId.current++;
    setMsgs((prev) => [...prev, { id: userId, role: 'user', text }]);
    setDraft('');
    setBusy(true);
    // 이어 묻기를 위해 직전 대화와 직전 근거를 함께 보낸다(홈 투표 질문 기록은 뉴스 대화가 아니므로 뺀다).
    const talk = msgs.filter((m) => m.text && m.id >= (seed ? VOTE_HISTORY_IDS : 0));
    const history = talk.slice(-10).map((m) => ({ role: m.role === 'user' ? ('user' as const) : ('assistant' as const), content: m.text }));
    const prevEvidence = [...msgs].reverse().find((m) => m.role === 'ai' && m.reply?.evidence?.length)?.reply?.evidence;
    void client.send({ text, replyId, history, prevEvidence }).then((reply) => {
      const aiId = nextId.current++;
      setMsgs((prev) => [...prev, { id: aiId, role: 'ai', text: reply.text, reply }]);
      setBusy(false);
      inputRef.current?.focus();
    });
  };

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    ask(text);
  };

  const reset = () => {
    if (busy) return;
    nextId.current = 1;
    setMsgs([introMessage()]);
    setDraft('');
    inputRef.current?.focus();
  };

  // 대화에서 모은 근거 기사 — 서랍에서 보고 빼고, 보고서의 각주로 쓴다.
  const [saved, setSaved] = useState<DemoEvidence[]>([]);
  const [trayOpen, setTrayOpen] = useState(false);
  const toggleSave = (e: DemoEvidence) =>
    setSaved((prev) => (prev.some((x) => evidenceKey(x) === evidenceKey(e)) ? prev.filter((x) => evidenceKey(x) !== evidenceKey(e)) : [...prev, e]));
  const makeReport = () => {
    if (busy) return;
    setTrayOpen(false);
    const userId = nextId.current++;
    setMsgs((prev) => [...prev, { id: userId, role: 'user', text: '이 근거로 보고서 만들어줘' }]);
    setBusy(true);
    // 백엔드가 있으면 모델이 쓴 초안, 없거나 실패하면 고정 틀(시안)로 보여 준다.
    void (client.report ? client.report(saved) : Promise.resolve(null)).then((doc) => {
      const aiId = nextId.current++;
      const failed = client.report !== undefined && doc === null;
      setMsgs((prev) => [
        ...prev,
        failed
          ? { id: aiId, role: 'ai', text: '지금은 초안을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.' }
          : { id: aiId, role: 'ai', text: '모은 기사 기준으로 초안을 만들었어요. 문장마다 근거를 달았고, 근거가 없는 문장은 따로 표시했어요.', report: doc ?? buildReport(saved) },
      ]);
      setBusy(false);
    });
  };
  // 홈에서 고른 답(시간대·형태) — 대화 기록의 그림에서 다른 항목을 눌러 다시 고를 수 있다.
  // 렌더에 쓰이지 않는 값이라 서버(null)와 달라도 하이드레이션에 영향이 없다.
  const [seed, setSeed] = useState<VoteSeed | null>(() => (typeof window === 'undefined' ? null : parseVoteSeed(new URLSearchParams(window.location.search))));
  const pickAgain = (kind: 'moments' | 'glances', index: number) => {
    if (!seed) return;
    const next: VoteSeed = kind === 'moments' ? { ...seed, momentId: MOMENTS[index].id } : { ...seed, glanceId: GLANCES[index].id };
    setSeed(next);
    // 처음 답한 부분(기록)만 새 답으로 다시 만들고, 그 뒤에 이어 나눈 대화는 그대로 둔다.
    setMsgs((prev) => [...buildVoteHistory(next), ...prev.filter((x) => x.id >= VOTE_HISTORY_IDS)]);
    // 홈과 같은 처리 — 이 기기의 선택과 하늘을 새 답으로 바꾸고 투표(기기당 최신 1건)도 갱신한다.
    saveChoice({ moment: next.momentId, glance: next.glanceId });
    if (kind === 'moments') applySky(next.momentId);
    const voterId = getVoterId();
    if (voterId) void recordOnboardingChoice(voterId, next.momentId, next.glanceId);
  };

  // 홈에서 넘어온 맥락 — ?m=&g= 는 홈 투표 대화(질문 2개와 답)를 이어 붙이고, ?q= 는 첫 질문으로 한 번 보낸다.
  const startedFromUrl = useRef(false);
  useEffect(() => {
    if (startedFromUrl.current) return;
    startedFromUrl.current = true;
    const params = new URLSearchParams(window.location.search);
    if (seed) {
      nextId.current = VOTE_HISTORY_IDS;
      void Promise.resolve().then(() => setMsgs(buildVoteHistory(seed)));
      return;
    }
    const q = params.get('q')?.trim();
    if (q) ask(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const lastAiId = [...msgs].reverse().find((m) => m.role === 'ai')?.id;

  return (
    <div className="cp">
      <style>{`
        .cp { min-height: 100dvh; background: transparent; color: ${INK}; display: flex; flex-direction: column; }
        .cp-hdr { position: sticky; top: 0; z-index: 10; background: rgba(243,242,238,.55); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border-bottom: 1px solid ${INK}; box-shadow: 0 2px 0 ${PAPER}, 0 3px 0 ${RULE}; }
        .cp-hdr-in { max-width: 720px; margin: 0 auto; padding: 12px 20px; display: flex; align-items: center; gap: 12px; }
        .cp-back { font-size: 13px; font-weight: 700; color: ${SOFT}; text-decoration: none; }
        .cp-back:hover { color: ${INK}; }
        .cp-title { font-family: 'Noto Serif KR', serif; font-weight: 900; font-size: 18px; letter-spacing: -.01em; }
        .cp-date { font-size: 11.5px; color: ${FAINT}; white-space: nowrap; margin-left: auto; }
        .cp-info { align-self: flex-start; background: rgba(255,255,255,.72); border: 1px solid ${RULE}; border-radius: 14px; padding: 10px 14px; max-width: 420px; }
        .cp-info p { margin: 6px 0 0; font-size: 12.5px; color: ${SOFT}; }
        .cp-info b { font-family: 'Noto Serif KR', serif; font-size: 17px; color: #d9604a; margin-right: 2px; }
        .cp-dots { display: flex; flex-wrap: wrap; gap: 3px 4px; max-width: 360px; }
        .cp-dots svg { fill: #d5dbe6; }
        .cp-dots svg.on { fill: #d9604a; }
        .cp-info { max-width: 460px; }
        .cp-info.raw { background: none; border: none; padding: 0; max-width: 580px; width: 100%; }
        .cp-donut { display: flex; align-items: center; gap: 14px; margin-bottom: 8px; }
        .cp-legend { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 5px; font-size: 12.5px; color: ${SOFT}; }
        .cp-legend li { display: flex; align-items: center; gap: 6px; }
        .cp-legend li.on { color: ${INK}; font-weight: 800; }
        .cp-legend i { width: 9px; height: 9px; border-radius: 50%; }
        .cp-legend b { margin-left: auto; padding-left: 14px; font-weight: 700; }
        .cp-opts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-bottom: 8px; }
        .cp-opts > div { position: relative; padding: 8px 8px 12px; border-radius: 10px; background: rgba(255,255,255,.6); border: 1px solid transparent; font-size: 12px; color: ${SOFT}; overflow: hidden; }
        .cp-opts > div.on { background: #fff; border-color: #5b8def; color: ${INK}; font-weight: 800; }
        .cp-opts span { display: block; }
        .cp-opts b { display: block; margin-top: 2px; font-size: 15px; font-family: 'Noto Serif KR', serif; }
        .cp-opts em { position: absolute; left: 0; bottom: 0; height: 4px; background: #b8c6e4; }
        .cp-opts > div.on em { background: #5b8def; }
        .cp-reset { border: 1px solid ${RULE}; border-radius: 999px; background: #fff; padding: 4px 10px; font: inherit; font-size: 12px; font-weight: 700; color: ${SOFT}; cursor: pointer; }
        .cp-reset:hover:not(:disabled) { border-color: ${INK}; color: ${INK}; }
        .cp-reset:disabled { opacity: .4; cursor: default; }
        .cp-row { animation: cp-in .32s ease both; }
        .cp { animation: cp-fade .45s ease both; }
        @keyframes cp-fade { from { opacity: 0; } to { opacity: 1; } }
        .cp-row:nth-child(2) { animation-delay: .05s; } .cp-row:nth-child(3) { animation-delay: .1s; } .cp-row:nth-child(4) { animation-delay: .15s; } .cp-row:nth-child(5) { animation-delay: .2s; }
        @keyframes cp-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        @media (prefers-reduced-motion: reduce) { .cp-row { animation: none; } }
        .cp-main { flex: 1; width: 100%; max-width: 720px; margin: 0 auto; padding: 24px 20px 12px; display: flex; flex-direction: column; gap: 18px; }
        .cp-row { display: flex; flex-direction: column; gap: 8px; max-width: 100%; }
        .cp-row.me { align-items: flex-end; }
        .cp-row.ai { align-items: flex-start; }
        .cp-bub { max-width: 88%; padding: 11px 14px; border-radius: 16px; font-size: 14.5px; line-height: 1.7; word-break: keep-all; }
        .cp-bub.me { background: ${INK}; color: ${PAPER}; border-bottom-right-radius: 5px; }
        .cp-bub.ai { background: #fff; border: 1px solid ${RULE}; border-bottom-left-radius: 5px; }
        .cp-ev { width: 88%; display: flex; flex-direction: column; gap: 6px; }
        .cp-ev-h { font-size: 11px; font-weight: 800; letter-spacing: .08em; color: ${SOFT}; }
        /* 에이전트 경로: 살펴본 각도(켜진 것은 ✓)와 일한 과정, 근거 카드의 각도 표시 */
        .cp-ang { display: flex; flex-wrap: wrap; gap: 6px; }
        .cp-ang i { font-style: normal; font-size: 11.5px; padding: 3px 9px; border-radius: 999px; background: rgba(255,255,255,.55); color: ${SOFT}; }
        .cp-ang i.on { background: #fff; color: ${INK}; font-weight: 700; }
        .cp-ang-tag { display: inline-block; margin-left: 6px; padding: 1px 7px; border-radius: 999px; background: rgba(91,141,239,.14); color: #3d70de; font-size: 11px; font-style: normal; font-weight: 700; }
        .cp-steps { font-size: 12px; color: ${SOFT}; }
        .cp-steps summary { cursor: pointer; width: fit-content; }
        .cp-steps ul { margin: 6px 0 0; padding-left: 18px; }
        .cp-card { background: #faf9f5; border: 1px solid ${RULE}; border-left: 3px solid ${INK}; border-radius: 10px; padding: 9px 12px; font-size: 13px; line-height: 1.55; }
        .cp-card b { font-weight: 800; }
        .cp-card span { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; color: ${SOFT}; font-size: 12px; }
        .cp-notice { width: 88%; font-size: 12.5px; line-height: 1.6; color: #7a4b12; background: #fff7ec; border: 1px solid #e6c9a0; border-radius: 10px; padding: 8px 12px; }
        .cp-chips { display: flex; flex-wrap: wrap; gap: 7px; max-width: 100%; }
        .cp-chip { border: 1px solid ${INK}; border-radius: 999px; padding: 6px 12px; font: inherit; font-size: 13px; background: #fff; color: ${INK}; cursor: pointer; }
        .cp-chip:hover:not(:disabled) { background: ${INK}; color: #fff; }
        .cp-chip:disabled { opacity: .4; cursor: default; }
        .cp-wait { font-size: 13px; color: ${FAINT}; padding-left: 4px; }
        .cp-foot { position: sticky; bottom: 0; background: rgba(243,242,238,.55); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border-top: 1px solid ${RULE}; }
        .cp-form { max-width: 720px; margin: 0 auto; padding: 12px 20px calc(14px + env(safe-area-inset-bottom)); display: flex; gap: 8px; }
        .cp-input { flex: 1; min-width: 0; height: 46px; padding: 0 16px; border: 1px solid ${INK}; border-radius: 14px; background: #fff; font: inherit; font-size: 14.5px; color: ${INK}; }
        .cp-input:focus { outline: none; box-shadow: 0 0 0 3px rgba(43,40,35,.12); }
        .cp-send { height: 46px; padding: 0 18px; border: none; border-radius: 14px; background: ${INK}; color: ${PAPER}; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; }
        .cp-send:disabled { background: #b9b5aa; cursor: default; }
        .cp-demo { max-width: 720px; margin: 0 auto; padding: 0 20px 10px; font-size: 11px; color: ${FAINT}; }
        @media (prefers-reduced-motion: reduce) { .cp-main * { scroll-behavior: auto; } .cp-orb, .cp-wait i { animation: none; } }

        /* ── 다듬기: 유리 질감 · 넉넉한 여백 · 하늘 포인트색 ── */
        .cp { --acc: var(--sky-accent, #d9604a); font-family: -apple-system, 'SF Pro Text', 'Pretendard Variable', Pretendard, 'Noto Sans KR', system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
        .cp-hdr { background: transparent; backdrop-filter: none; -webkit-backdrop-filter: none; border: none; box-shadow: none; }
        .cp-hdr-in { max-width: 760px; padding: 18px 24px 10px; gap: 10px; }
        .cp-back { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; background: rgba(255,255,255,.55); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); box-shadow: 0 1px 0 rgba(255,255,255,.7) inset, 0 4px 14px rgba(20,20,40,.08); font-size: 16px; color: ${INK}; transition: transform .2s; }
        .cp-back:hover { transform: translateX(-2px); }
        .cp-title { display: inline-flex; align-items: center; gap: 8px; font-family: inherit; font-weight: 800; font-size: 15px; letter-spacing: .14em; color: ${INK}; }
        .cp-orb { width: 18px; height: 18px; border-radius: 50%; background: radial-gradient(circle at 32% 28%, #fff 0, rgba(255,255,255,0) 42%), conic-gradient(from 210deg, var(--acc), #ffd9a8, #9fd0ff, var(--acc)); box-shadow: 0 0 14px color-mix(in srgb, var(--acc) 45%, transparent); animation: cp-spin 14s linear infinite; }
        @keyframes cp-spin { to { transform: rotate(360deg); } }
        .cp-date { display: none; }
        .cp-reset { background: rgba(255,255,255,.55); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border: none; box-shadow: 0 1px 0 rgba(255,255,255,.7) inset, 0 4px 14px rgba(20,20,40,.08); padding: 7px 14px; }
        .cp-main { max-width: 760px; padding: 18px 24px 152px; gap: 22px; }  /* 152px: 입력창·안내줄(약 118px) + 위쪽 페이드(22px)보다 넉넉히 — 마지막 후속 질문 칩이 입력창 뒤로 가리지 않게 */
        .cp-bub { font-size: 16px; line-height: 1.75; letter-spacing: -.011em; }
        .cp-bub.ai { position: relative; background: rgba(255,255,255,.58); backdrop-filter: blur(18px) saturate(1.3); -webkit-backdrop-filter: blur(18px) saturate(1.3); border: 1px solid rgba(255,255,255,.7); box-shadow: 0 8px 28px rgba(30,30,60,.07), 0 1px 0 rgba(255,255,255,.8) inset; border-radius: 22px 22px 22px 6px; padding: 13px 18px; }
        .cp-bub.me { background: linear-gradient(180deg, rgba(40,40,52,.92), rgba(24,24,34,.94)); box-shadow: 0 10px 26px rgba(15,15,30,.22); border-radius: 22px 22px 6px 22px; padding: 12px 18px; }
        .cp-info.raw { max-width: 100%; }
        .cp-info.raw > * { filter: drop-shadow(0 10px 24px rgba(30,30,60,.08)); }
        .cp-chips { gap: 8px; }
        .cp-chip { border: none; background: rgba(255,255,255,.6); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); box-shadow: 0 1px 0 rgba(255,255,255,.8) inset, 0 4px 14px rgba(20,20,40,.08); padding: 9px 15px; font-size: 13.5px; font-weight: 600; transition: transform .18s, background .18s, color .18s; }
        .cp-chip:hover:not(:disabled) { background: ${INK}; color: #fff; transform: translateY(-1px); }
        .cp-card { background: rgba(255,255,255,.55); border: 1px solid rgba(255,255,255,.7); border-left: 3px solid var(--acc); border-radius: 14px; }
        .cp-notice { border-radius: 14px; }
        .cp-wait { display: inline-flex; gap: 5px; padding: 10px 4px; }
        .cp-wait i { width: 7px; height: 7px; border-radius: 50%; background: var(--acc); opacity: .35; animation: cp-dot 1.1s ease-in-out infinite; }
        .cp-wait i:nth-child(2) { animation-delay: .15s; } .cp-wait i:nth-child(3) { animation-delay: .3s; }
        @keyframes cp-dot { 0%, 100% { opacity: .25; transform: translateY(0); } 50% { opacity: 1; transform: translateY(-3px); } }
        /* 입력창 줄은 완전히 불투명하게 깔고, 본문이 지나가는 위쪽 가장자리에만 22px 페이드를 둔다 —
           입력창 유리 너머로 본문 글자가 비쳐 보이지 않게(후속 칩·본문이 입력창과 겹쳐 보이던 원인). */
        .cp-foot { background: rgb(243,242,238); backdrop-filter: none; -webkit-backdrop-filter: none; border: none; }
        .cp-foot::before { content: ''; position: absolute; left: 0; right: 0; top: -22px; height: 22px; background: linear-gradient(180deg, rgba(243,242,238,0), rgb(243,242,238)); pointer-events: none; }
        .cp-form { position: relative; max-width: 760px; padding: 8px 24px 6px; display: block; }
        .cp-input { width: 100%; height: 58px; padding: 0 64px 0 24px; border: 1px solid rgba(255,255,255,.75); border-radius: 29px; background: rgba(255,255,255,.72); backdrop-filter: blur(22px) saturate(1.4); -webkit-backdrop-filter: blur(22px) saturate(1.4); box-shadow: 0 14px 40px rgba(30,30,60,.14), 0 1px 0 rgba(255,255,255,.9) inset; font-size: 16px; }
        .cp-input::placeholder { color: ${FAINT}; }
        .cp-input:focus { box-shadow: 0 14px 40px rgba(30,30,60,.16), 0 0 0 3px color-mix(in srgb, var(--acc) 28%, transparent); }
        .cp-send { position: absolute; right: 32px; top: 16px; width: 42px; height: 42px; padding: 0; display: grid; place-items: center; border-radius: 50%; background: ${INK}; transition: transform .18s, background .18s; }
        .cp-send:hover:not(:disabled) { transform: scale(1.06); background: var(--acc); }
        .cp-send:disabled { background: rgba(43,40,35,.22); }
        .cp-demo { max-width: 760px; padding: 4px 24px 14px; text-align: center; font-size: 11px; color: rgba(43,40,35,.5); }

        /* ── 2차 다듬기: 답변은 말풍선 없이 글로, 도형은 한 가지 언어(유리·헤어라인·큰 반경)로 통일 ── */
        /* 상단 바·입력창은 스크롤된 본문이 비쳐 보이지 않게 유리판을 실제로 깐다(투명 배경 + 마스크 페이드는
           본문 글자가 제목·후속 질문 칩과 겹쳐 읽히던 원인이었다 — 2026-12-17 대화 화면 가독성 수정). */
        .cp-hdr { background: rgb(243,242,238); backdrop-filter: none; -webkit-backdrop-filter: none; border-bottom: 1px solid rgba(43,40,35,.08); }
        .cp-hdr::before { content: none; }
        .cp-main { gap: 26px; }
        .cp-bub.ai { background: none; border: none; box-shadow: none; backdrop-filter: none; -webkit-backdrop-filter: none; border-radius: 0; padding: 0 4px; max-width: 92%; font-size: 17.5px; line-height: 1.85; font-weight: 450; letter-spacing: -.018em; color: ${INK}; text-shadow: 0 1px 0 rgba(255,255,255,.35); }
        .cp-bub.me { background: rgba(255,255,255,.72); color: ${INK}; border: 1px solid rgba(255,255,255,.85); box-shadow: 0 6px 20px rgba(30,30,60,.08), 0 1px 0 #fff inset; backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border-radius: 22px 22px 8px 22px; font-size: 15.5px; font-weight: 600; padding: 11px 18px; }
        .cp-row { animation: cp-rise .5s cubic-bezier(.2,.7,.2,1) both; }
        @keyframes cp-rise { from { opacity: 0; transform: translateY(10px); filter: blur(5px); } to { opacity: 1; transform: none; filter: none; } }
        .cp .mpk-fq, .cp .vr.mpk-fq { background: rgba(255,255,255,.5); border: 1px solid rgba(255,255,255,.75); border-radius: 28px; box-shadow: 0 14px 40px rgba(30,30,60,.08), 0 1px 0 rgba(255,255,255,.9) inset; backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); padding: 14px 16px 10px; }
        .cp .mpk-a { border-radius: 20px; }
        .cp .mpk-art { border-radius: 14px; }
        .cp .mpk-t { font-size: 13.5px; }
        .cp-chip { font-size: 13px; padding: 8px 14px; border-radius: 999px; background: rgba(255,255,255,.5); border: 1px solid rgba(255,255,255,.8); box-shadow: 0 1px 0 #fff inset; }
        .cp-chip::after { content: '↗'; margin-left: 6px; font-size: 11px; opacity: .45; transition: opacity .18s, transform .18s; display: inline-block; }
        .cp-chip:hover:not(:disabled)::after { opacity: 1; transform: translate(1px, -1px); }
        .cp-card { position: relative; padding-right: 86px; }
        .cp-save { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); border: none; border-radius: 999px; padding: 6px 11px; background: rgba(43,40,35,.08); color: #2b2823; font: inherit; font-size: 11.5px; font-weight: 700; cursor: pointer; transition: background .18s, color .18s; }
        .cp-save:hover { background: rgba(43,40,35,.16); }
        .cp-save.on { background: var(--acc); color: #fff; }
        .cp-ev-h { letter-spacing: .14em; font-size: 10.5px; }
        .cp-card { border-left: none; border: 1px solid rgba(255,255,255,.8); background: rgba(255,255,255,.55); border-radius: 18px; padding: 11px 92px 11px 14px; box-shadow: 0 6px 18px rgba(30,30,60,.06); }
        .cp-card b { font-weight: 700; }
        .cp-notice { background: rgba(255,247,236,.7); border: 1px solid rgba(230,201,160,.7); border-radius: 18px; backdrop-filter: blur(12px); }
      `}</style>

      <header className="cp-hdr">
        <div className="cp-hdr-in">
          <Link href="/" className="cp-back" aria-label="홈으로">←</Link>
          <span className="cp-title"><i className="cp-orb" aria-hidden />LENS</span>
          <span className="cp-date">{DATE_LABEL}</span>
          <button type="button" className="cp-reset cp-tray-btn" onClick={() => setTrayOpen(true)} style={{ marginLeft: 0 }}>근거 {saved.length}</button>
          <button type="button" className="cp-reset" onClick={reset} disabled={busy || msgs.length <= 1}>새 대화</button>
        </div>
      </header>

      <main className="cp-main" aria-live="polite">
        {msgs.map((m) => (
          <div key={m.id} className={`cp-row ${m.role === 'user' ? 'me' : 'ai'}`}>
            {m.info ? (
              m.info.chart && renderChart ? (
                <div className="cp-info raw">{renderChart(m.info.chart, (i) => pickAgain(m.info!.chart!.kind, i))}</div>
              ) : (
                <div className="cp-info">
                  {m.info.chart && <ChartView chart={m.info.chart} />}
                  <PeopleDots pct={m.info.pct} />
                  <p><b>{m.info.pct}%</b> · {m.info.caption}</p>
                </div>
              )
            ) : (
              <div className={`cp-bub ${m.role === 'user' ? 'me' : 'ai'}`}>{m.text}</div>
            )}

            {m.role === 'ai' && m.reply?.evidence && (
              <div className="cp-ev">
                <span className="cp-ev-h">근거 기사 · {m.reply.evidence.length}건</span>
                {m.reply.angles && (
                  <span className="cp-ang" aria-label="살펴본 각도">
                    {[...m.reply.angles.covered.map((a) => ({ ...a, on: true })), ...m.reply.angles.remaining.map((a) => ({ ...a, on: false }))].map((a) => (
                      <i key={a.id} className={a.on ? 'on' : undefined}>{a.on ? `${a.label} ✓` : a.label}</i>
                    ))}
                  </span>
                )}
                {m.reply.steps && m.reply.steps.length > 0 && (
                  <details className="cp-steps">
                    <summary>일한 과정</summary>
                    <ul>{m.reply.steps.map((s) => <li key={s}>{s}</li>)}</ul>
                  </details>
                )}
                {m.reply.evidence.map((e) => (
                  <div key={e.title + e.date} className="cp-card">
                    <b>{e.link ? <a href={e.link} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>{e.title}</a> : e.title}</b> <span style={{ display: 'inline', marginLeft: 4 }}>{e.date}</span>
                    {e.angle && m.reply?.angles && <em className="cp-ang-tag">{m.reply.angles.covered.find((a) => a.id === e.angle)?.label}</em>}
                    <span>{e.note}</span>
                    <button type="button" className={`cp-save${saved.some((x) => evidenceKey(x) === evidenceKey(e)) ? ' on' : ''}`} onClick={() => toggleSave(e)}>
                      {saved.some((x) => evidenceKey(x) === evidenceKey(e)) ? '담음 ✓' : '담기 +'}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {m.report && <ReportCard doc={m.report} />}

            {m.role === 'ai' && m.reply?.notice && <div className="cp-notice" role="note">{m.reply.notice}</div>}

            {m.role === 'ai' && m.id === lastAiId && m.reply && m.reply.chips.length > 0 && (
              <div className="cp-chips">
                {m.reply.chips.map((c) => (
                  <button key={c.label} type="button" className="cp-chip" disabled={busy} onClick={() => ask(c.label, c.next)}>
                    {c.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}

        {busy && <p className="cp-wait"><i /><i /><i /></p>}
        <div ref={endRef} />
      </main>

      {trayOpen && <EvidenceTray items={saved} onRemove={(k) => setSaved((p) => p.filter((x) => evidenceKey(x) !== k))} onClose={() => setTrayOpen(false)} onMake={makeReport} />}

      <div className="cp-foot">
        <form
          className="cp-form"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <input
            ref={inputRef}
            className="cp-input"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="궁금한 걸 물어보세요"
            aria-label="질문 입력"
            disabled={busy}
            maxLength={300}
          />
          <button type="submit" className="cp-send" disabled={busy || !draft.trim()} aria-label="보내기">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden><path d="M10 16V4M4.5 9.5 10 4l5.5 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </form>
        <p className="cp-demo">{client.report ? '서울경제 기사에 근거해 답해요 · 중요한 수치는 기사 원문으로 확인하세요' : '데모 화면 · 응답은 고정 시안이며 실제 기사·수치가 아닙니다'}</p>
      </div>
    </div>
  );
}

'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowUp } from 'lucide-react';
import { useAuth } from '@/features/auth';
import type { httpChatClient } from '@/features/chat';
import { optimizedImageUrl } from '@/shared/lib/media/optimizedImage';
import { rememberReturnTo } from '@/shared/lib/auth/returnTo';
import { getVoterId } from '@/shared/lib/device/voterId';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import { FREE_QUESTIONS, readGuestLeft, saveGuestLeft, subscribeGuestLeft } from './guestLeft';
import styles from './LensAiPanel.module.css';

type Reply = Awaited<ReturnType<typeof httpChatClient.send>>;
/** about은 물을 때 읽고 있던 기사 id. */
type Turn = { about?: string } & ({ role: 'user'; content: string } | { role: 'assistant'; content: string; reply: Reply });

const MAX_MESSAGE = 300; // 서버(lens-chat)가 받는 최대 길이
const TITLE_CHARS = 64;

interface Props {
  /** 검색 결과 옆에서 쓸 때의 검색어. */
  q?: string;
  /** 기사 옆에서 쓸 때 읽고 있는 기사. 이 기사를 1순위 근거로 답한다. 다음 글을 이어 읽으면 그 글로 바뀐다. */
  story?: { id: string; title: string };
}

const PENGUIN = optimizedImageUrl('/mascot/idle.webp', 44 * 3);

function Penguin({ size }: { size: number }) {
  return (
    <span className={styles.penguin} style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={PENGUIN} alt="" width={size} height={size} draggable={false} />
    </span>
  );
}

/**
 * 검색 결과와 기사 오른쪽의 AI LENS 창. LENS 대화(/chat)와 같은 서버에 물어 근거 기사와 함께 답한다.
 * 답변마다 모델 비용이 들어 화면을 열 때 자동으로 부르지 않고, 질문을 누르거나 보낼 때만 부른다.
 * 로그인하지 않아도 3번까지 물을 수 있고(횟수는 서버가 센다) 그 뒤에는 로그인을 안내한다.
 * 기사를 이어 읽어 story 가 바뀌면 대화는 화면에 남기고, 서버에는 지금 기사에 대한 대화만 보낸다.
 * 검색어나 페이지가 바뀌면 부모가 key 로 새로 만들어 앞 주제의 대화가 섞이지 않게 한다.
 */
export function LensAiPanel({ q = '', story }: Props) {
  const { isAuthenticated, isLoading } = useAuth();
  const guestLeft = useSyncExternalStore(subscribeGuestLeft, readGuestLeft, () => FREE_QUESTIONS);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [opened] = useState(story?.id);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const log = useRef<HTMLDivElement>(null);

  // 창 안에서만 스크롤한다(페이지는 움직이지 않는다). 답이 오면 답의 첫 줄부터 보이게 한다.
  useEffect(() => {
    const box = log.current;
    const last = box?.querySelector<HTMLElement>('[data-turn]:last-of-type');
    if (box && last) box.scrollTop = last.offsetTop - box.offsetTop;
  }, [turns]);

  const ask = async (question: string, from: 'suggested' | 'typed') => {
    const text = question.trim();
    if (!text || busy) return;
    trackEvent('ai_panel_ask', { place: story ? 'article' : 'search', from });
    // '왜 중요해?'처럼 주제가 없는 질문도 이 기사로 찾도록 제목을 붙여 보낸다(화면에는 질문만 보인다).
    const message = story ? `${text}\n기사 ${story.title.slice(0, TITLE_CHARS)}` : text;
    const about = story?.id;
    const same = turns.filter((t) => t.about === about);
    const history = same.slice(-10).map(({ role, content }) => ({ role, content }));
    const prevEvidence = same.findLast((t) => t.role === 'assistant' && t.reply.evidence?.length);
    setTurns((prev) => [...prev, { role: 'user', content: text, about }]);
    setDraft('');
    setBusy(true);
    let reply: Reply;
    try {
      const { httpChatClient: client } = await import('@/features/chat');
      reply = await client.send({ text: message, history, story, prevEvidence: prevEvidence?.role === 'assistant' ? prevEvidence.reply.evidence : undefined, guestId: isAuthenticated ? undefined : getVoterId() ?? undefined });
      if (reply.guestRemaining !== undefined) saveGuestLeft(reply.guestRemaining);
    } catch {
      reply = { text: '지금은 답을 가져오지 못했어요. 잠시 뒤 다시 시도해 주세요.', chips: [] };
    }
    setTurns((prev) => [...prev, { role: 'assistant', content: reply.text, reply, about }]);
    setBusy(false);
  };

  const last = turns.at(-1);
  const suggestions = last?.role === 'assistant' && last.about === story?.id
    ? last.reply.chips.map((c) => c.label)
    : story ? ['쉽게 풀어서 설명해줘', '이 일이 왜 중요해?', '앞으로 전망은 어때?']
    : q ? [`${q} 소식 알려줘`, `${q} 왜 중요해?`, `${q} 최근 흐름 알려줘`] : ['오늘 주요 뉴스 알려줘', '환율 소식 알려줘'];
  const usedUp = !isAuthenticated && guestLeft === 0;
  const needsLogin = last?.role === 'assistant' && last.reply.notice?.startsWith('로그인 필요');

  return (
    <section className={styles.panel} aria-label="AI LENS에게 묻기">
      <div className={styles.head}>
        <Penguin size={44} />
        <div><h2>AI LENS</h2><small>길잡이 펭귄</small></div>
      </div>
      {story && story.id !== opened && <p className={styles.now}><b>지금 읽는 기사</b>{story.title}</p>}
      {turns.length === 0 && <p className={styles.intro}>{story ? '이 기사에서 궁금한 점을 물어보세요. 이 기사를 먼저 보고 답해 드려요.' : q ? <>‘<b>{q}</b>’에 대해 물어보세요. 서울경제 기사로 답해 드려요.</> : '뉴스에 대해 물어보세요. 서울경제 기사로 답해 드려요.'}</p>}

      {turns.length > 0 && (
        <div ref={log} className={styles.log} role="log" aria-busy={busy} tabIndex={0} aria-label="AI LENS 대화">
          {turns.map((t, i) => t.role === 'user' ? <p key={i} data-turn className={styles.me}>{t.content}</p> : (
            <div key={i} data-turn className={styles.answer}>
              <Penguin size={28} />
              <p>{t.content}</p>
              {t.reply.notice && <small>{t.reply.notice}</small>}
              {!!t.reply.evidence?.length && (
                <ul aria-label="근거 기사">
                  <li aria-hidden>근거 기사</li>
                  {t.reply.evidence.map((e, j) => <li key={j}>{e.link ? <a href={e.link} target="_blank" rel="noopener noreferrer">{e.title}</a> : e.title} <small>{e.date}</small></li>)}
                </ul>
              )}
            </div>
          ))}
          {busy && <p className={styles.busy} role="status"><Penguin size={28} />기사를 찾아 읽는 중…</p>}
        </div>
      )}

      {isLoading ? <p className={styles.intro} role="status">로그인 상태 확인 중…</p> : needsLogin || (usedUp && !busy) ? (
        <>
          {usedUp && !needsLogin && <p className={styles.free} role="status">무료 질문 {FREE_QUESTIONS}번을 모두 쓰셨어요. 로그인하면 계속 물어볼 수 있어요.</p>}
          <Link href="/login" prefetch={false} className={styles.login} onClick={() => rememberReturnTo(window.location.pathname + window.location.search)}>로그인하고 물어보기</Link>
        </>
      ) : (
        <>
          {!busy && suggestions.length > 0 && (
            <ul className={styles.chips} aria-label="추천 질문">
              {suggestions.map((s) => <li key={s}><button type="button" onClick={() => void ask(s, 'suggested')}>{s}</button></li>)}
            </ul>
          )}
          <form className={styles.form} onSubmit={(e) => { e.preventDefault(); void ask(draft, 'typed'); }}>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={story ? MAX_MESSAGE - TITLE_CHARS - 4 : MAX_MESSAGE} placeholder={turns.length ? '이어서 물어보세요' : '직접 물어보세요'} aria-label="AI LENS에게 할 질문" autoComplete="off" enterKeyHint="send" />
            <button type="submit" data-fx="own" disabled={busy || !draft.trim()} aria-label="질문 보내기"><ArrowUp size={16} strokeWidth={2.4} aria-hidden /></button>
          </form>
          {!isAuthenticated && <p className={styles.free} role="status">{guestLeft === FREE_QUESTIONS ? `로그인 없이 ${FREE_QUESTIONS}번까지 물어볼 수 있어요.` : `무료 질문이 ${guestLeft}번 남았어요.`}</p>}
        </>
      )}
      <p className={styles.foot}>AI 답변이에요. 중요한 수치는 기사 원문으로 확인하세요.</p>
    </section>
  );
}

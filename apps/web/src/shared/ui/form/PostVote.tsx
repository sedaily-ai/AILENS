'use client';

import { ChartNoAxesColumn } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { castPostVote, fetchPostVote, type PostVoteState } from '@/shared/lib/api/postVoteApi';
import { getVoterId } from '@/shared/lib/device/voterId';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import { usePollView } from '@/shared/lib/tracking/usePollView';
import { pollResult } from './pollResult';
import { PollOptions } from './PollOptions';

interface Props {
  /** 투표가 놓인 화면. 참여 기록에서 메인과 기사를 나눈다. */
  place: 'home' | 'article';
  relay?: boolean;
  slug: string;
  title: string;
  choices: string[];
  /** 주면 기사 본문 모양 대신 그 모양을 쓴다. */
  className?: string;
}

/** 1기사 투표(기사 본문·홈 공용). 투표한 사람에게만 결과를 보이며, 보이는 방식은 참여한 사람 수로 정한다(pollResult). 다시 고르면 서버의 표가 새 선택으로 바뀐다. */
export function PostVote({ place, relay, slug, title, choices, className = 'reader-poll' }: Props) {
  // 서버 HTML과 첫 클라이언트 렌더를 같게 두려고 투표 전 상태로 시작하고, 마운트 뒤에 내 투표 여부를 읽는다.
  const [state, setState] = useState<PostVoteState>({ my_choice: null, counts: null });
  const [pending, setPending] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  /** '투표 다시하기'를 눌러 새로 고르는 중 */
  const [redo, setRedo] = useState(false);
  const box = useRef<HTMLElement>(null);
  usePollView(box, slug, place);

  useEffect(() => {
    const id = getVoterId();
    if (!id) return;
    let alive = true;
    fetchPostVote(slug, id).then((s) => {
      if (alive && s) setState(s);
    });
    return () => {
      alive = false;
    };
  }, [slug]);

  // 다시 고르는 동안에는 투표 전처럼 보인다. 새로 고르기 전까지 서버의 표는 그대로다.
  const mine = redo ? null : state.my_choice;
  const result = mine ? pollResult(state.counts) : null;

  async function pick(key: string) {
    if (mine || pending) return;
    const id = getVoterId();
    if (!id) return setFailed(true);
    setFailed(false);
    setPending(key);
    const next = await castPostVote(slug, id, key);
    setPending(null);
    if (!next) return setFailed(true);
    setState(next);
    setRedo(false);
    trackEvent('post_vote', { post: slug, option: next.my_choice ?? key, place });
  }

  const question = title.replace(/^투표[\s:：]+/, '').trim() || title;
  const note = failed ? '저장하지 못했어요. 다시 선택해 주세요.'
    : pending ? '선택을 저장하고 있어요.'
    : result ? result.note
    : redo ? '다시 하나를 선택해 주세요. 고르기 전까지는 앞서 한 투표가 유지돼요.'
    : '하나를 선택해 주세요.';
  return (
    <section ref={box} id={relay ? undefined : 'reader-vote'} className={className} aria-label="독자 투표">
      <div className="poll-head">
        <strong><ChartNoAxesColumn size={19} strokeWidth={3} aria-hidden/>독자 투표</strong>
        <span>익명 투표</span>
      </div>
      <div className="poll-question">{question}</div>
      <PollOptions
        ariaLabel={question}
        options={choices.map((label, i) => ({ key: `o${i + 1}`, label }))}
        myChoice={mine}
        counts={result?.show ? state.counts : null}
        unit={result?.show === 'people' ? 'people' : 'percent'}
        pending={pending}
        onPick={pick}
        note={note}
        frozen={!!mine}
      />
      {mine && !pending && (
        <button type="button" className="pl-btn" data-quiet onClick={() => { setFailed(false); setRedo(true); }}>투표 다시하기</button>
      )}
    </section>
  );
}

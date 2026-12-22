'use client';

import { ChartNoAxesColumn } from 'lucide-react';
import { useEffect, useState } from 'react';
import { castPostVote, fetchPostVote, type PostVoteState } from '@/shared/lib/api/postVoteApi';
import { getVoterId } from '@/shared/lib/device/voterId';
import { applyChoice } from '@ailens/domain';
import { PollOptions } from '@/shared/ui/form/PollOptions';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';

// parseVoteChoices 는 웹·앱 공용이라 @ailens/domain 으로 옮겼다(기존 import 경로를 지키는 재수출).
export { parseVoteChoices } from '@ailens/domain';

export function PostVote({ relay, slug, title, choices }: { relay?: boolean; slug: string; title: string; choices: string[] }) {
  // 서버 HTML과 첫 클라이언트 렌더를 같게 두려고 투표 전 상태로 시작하고, 마운트 뒤에 내 투표 여부를 읽는다.
  const [state, setState] = useState<PostVoteState>({ my_choice: null, counts: null });
  const [pending, setPending] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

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

  async function pick(key: string) {
    if (state.my_choice === key || pending) return;
    const id = getVoterId();
    if (!id) return setFailed(true);
    setFailed(false);
    const prev = state;
    setPending(key);
    if (prev.my_choice) setState(applyChoice(prev, key)); // 이미 투표했으면 화면을 먼저 옮기고
    const next = await castPostVote(slug, id, key);
    setPending(null);
    if (!next) {
      setState(prev);
      return setFailed(true);
    }
    setState(next);
    trackEvent('post_vote', { post: slug, option: next.my_choice ?? key });
  }

  const total = state.counts ? Object.values(state.counts).reduce((a, b) => a + b, 0) : 0;
  const question = title.replace(/^투표[\s:：]+/, '').trim() || title;
  const note = failed ? '저장하지 못했어요. 다시 선택해 주세요.'
    : pending ? '선택을 저장하고 있어요.'
    : state.my_choice ? '다른 보기를 누르면 선택을 바꿀 수 있어요.'
    : '하나를 선택하면 투표 결과가 보여요.';
  return (
    <section id={relay ? undefined : "reader-vote"} className="reader-poll" aria-label="독자 투표">
      <div className="poll-head">
        <strong><ChartNoAxesColumn size={19} strokeWidth={3} aria-hidden/>독자 투표</strong>
        <span role="status">
          {total > 0 ? (
            <>
              <span className="poll-avatars" aria-hidden="true" title="익명 투표용 가상 이미지">
                {Array.from({ length: Math.min(total, 4) }, (_, index) => <span key={index} />)}
              </span>
              {total.toLocaleString('ko-KR')}명 참여
            </>
          ) : state.counts ? '첫 의견을 남겨보세요' : '익명 투표'}
        </span>
      </div>
      <div className="poll-question">{question}</div>
      <PollOptions
        ariaLabel={question}
        options={choices.map((label, i) => ({ key: `o${i + 1}`, label }))}
        myChoice={state.my_choice}
        counts={state.counts}
        pending={pending}
        onPick={pick}
        note={note}
      />
    </section>
  );
}

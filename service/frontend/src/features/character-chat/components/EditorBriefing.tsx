import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowUpRight, Play } from 'lucide-react';
import { fetchLensBySlug } from '@/shared/lib/api/cmsPostsApi';
import type { CmsLensItem } from '@/shared/lib/api/cmsPostTypes';
import type { ChatStory, EditorTopics } from '../types';
import type { CastMember } from '../lib/cast';
import { designs, editorName } from '../lib/editorTheme';
import { perspectivesOf } from '../lib/storyPerspectives';

interface Props {
  stories: ChatStory[];
  topics: EditorTopics;
  editor: CastMember;
  hasChat: (editor: string, id: string) => boolean;
  onStory: (id: string) => void;
  onStart: (editor: string, id: string) => void;
}

type AudioState = { status: 'idle' | 'loading' | 'missing' | 'error' }
  | { status: 'ready'; url: string; transcript?: string | null };

const getPodcast = (items: CmsLensItem[]) => items.find(item => item.format === 'podcast' || item.label === '팟캐스트');

function BriefingAudio({ story }: { story: ChatStory }) {
  const [state, setState] = useState<AudioState>({ status: 'idle' });
  const audio = useRef<HTMLAudioElement>(null);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  useEffect(() => {
    if (state.status !== 'ready') return;
    const player = audio.current;
    // 브라우저가 받아오기 이후의 재생을 제한하면 표시된 기본 재생 버튼을 쓸 수 있다.
    void player?.play().catch(() => {});
    return () => player?.pause();
  }, [state.status]);

  const load = async () => {
    setState({ status: 'loading' });
    const detail = await fetchLensBySlug(story.id);
    if (!active.current) return;
    if (!detail) {
      setState({ status: 'error' });
      return;
    }
    const item = getPodcast(detail.lenses);
    setState(item?.media_url
      ? { status: 'ready', url: item.media_url, transcript: item.transcript }
      : { status: 'missing' });
  };

  if (state.status === 'ready') return (
    <div className="cc-briefing-audio">
      <audio ref={audio} src={state.url} controls aria-label="기사 오디오" onError={() => setState({ status: 'error' })} />
      {state.transcript && <details>
        <summary>오디오 대본</summary>
        <div>{state.transcript}</div>
      </details>}
    </div>
  );
  if (state.status === 'missing') return <p className="cc-briefing-message">이 기사는 글로 읽을 수 있어요.</p>;
  return (
    <>
      <button className="cc-briefing-play" onClick={() => void load()} disabled={state.status === 'loading'}>
        <Play size={16} aria-hidden />
        {state.status === 'loading' ? '오디오 불러오는 중…' : state.status === 'error' ? '오디오 다시 불러오기' : '기사 오디오 듣기'}
      </button>
      {state.status === 'error' && <small className="cc-briefing-message" role="status">오디오를 불러오지 못했어요.</small>}
    </>
  );
}

export function EditorBriefing({ stories, topics, editor, hasChat, onStory, onStart }: Props) {
  const name = editorName(editor);
  const topic = topics[editor.id];
  const recommended = stories.find(item => item.id === topic?.storyId);
  const pick = recommended ?? stories.find(item => item.mainEditor === editor.id);
  const story = pick ?? stories[0];
  if (!story) return null;
  const perspective = perspectivesOf(story).find(item => item.editor === editor.id);
  const normalize = (line: string) => line.trim().replace(/[.!?]$/, '');
  const summary = [perspective?.excerpt, recommended ? topic?.line : undefined, story.deck]
    .find(line => line && normalize(line) && normalize(line) !== normalize(story.headline));
  const accent = designs[editor.id]?.accent;
  const action = hasChat(editor.id, story.id) ? '대화 이어가기' : '이 기사 물어보기';

  return (
    <section className="cc-briefing" aria-labelledby="cc-briefing-title" style={{ '--briefing-accent': accent } as CSSProperties}>
      <h2 id="cc-briefing-title">오늘의 브리핑</h2>
      <div className="cc-briefing-story">
        <p className="cc-briefing-byline">{pick ? `${name}의 추천 기사` : '함께 읽을 기사'}{story.date && <time dateTime={story.date}> · {story.date.replace(/-/g, '.')}</time>}</p>
        <h3>{story.headline}</h3>
        {summary && <p className="cc-briefing-summary">{summary}</p>}
        <div className="cc-briefing-actions">
          {story.hasAudio && <BriefingAudio key={editor.id + ':' + story.id} story={story} />}
          <button onClick={() => onStory(story.id)}>기사 보기 <ArrowUpRight size={15} aria-hidden /></button>
          <button aria-label={`${name}에게 ${action}`} onClick={() => onStart(editor.id, story.id)}>
            {action} <ArrowUpRight size={15} aria-hidden />
          </button>
        </div>
      </div>
    </section>
  );
}

import { useRef, useState, type CSSProperties } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Heart, ListFilter, MessageCircle } from 'lucide-react';
import { josa } from '@/shared/lib/content/josa';
import { EditorPortrait } from '@/entities/editor';
import { OPEN_CAST } from '../lib/cast';
import { hookOf, portraitOf } from '../lib/editorScript';
import type { ChatStory, EditorTopics } from '../types';
import { designs, editorName } from '../lib/editorTheme';
import { Greeting } from './Greeting';

const editors = OPEN_CAST.filter(e => !e.guide);

interface StageProps {
  stories: ChatStory[];
  topics: EditorTopics;
  likes: string[];
  onLike: (id: string) => void;
  onProfile: (editor: string) => void;
  onStory: (id: string) => void;
  onStart: (editor: string, id: string) => void;
  hasChat: (editor: string, id: string) => boolean;
  onBrowse: () => void;
  selected: string;
  onSelect: (id: string) => void;
}

export function EditorStage({stories,topics,likes,onLike,onProfile,onStory,onStart,hasChat,onBrowse,selected,onSelect}: StageProps) {
  const [onlyLiked, setOnlyLiked] = useState(false);
  const touch = useRef<{x:number;y:number} | null>(null);
  const choices = onlyLiked ? editors.filter(e => likes.includes(e.id)) : editors;
  const editor = choices.find(e => e.id === selected) ?? choices.find(e => topics[e.id]) ?? choices[0];
  const move = (delta:number) => onSelect(choices[(choices.indexOf(editor)+delta+choices.length)%choices.length].id);
  const filter = <button className="cc-favs" aria-pressed={onlyLiked} onClick={() => setOnlyLiked(!onlyLiked)}>
    <ListFilter size={17} aria-hidden /> 좋아요만
  </button>;
  if (!editor) return <div className="cc-empty">
    <p>좋아요한 에디터가 없어요.</p><button onClick={() => setOnlyLiked(false)}>전체 에디터 보기</button>
  </div>;
  const id = editor.id;
  const theme = designs[id] ?? {name:editor.nickname, accent:'#d7b7ff', tint:'#38234f', ink:''};
  const story = stories.find(s => s.id === topics[id]?.storyId);
  const returning = story && hasChat(id,story.id);
  const liked = likes.includes(id);
  return <section className="cc-showcase" aria-label="오늘의 AI 에디터" style={{'--accent':theme.accent,'--tint':theme.tint} as CSSProperties}>
    <div className="cc-stage-cover" onTouchStart={e => {
      const t = e.touches[0];
      touch.current = e.touches.length === 1 ? {x:t.clientX,y:t.clientY} : null;
    }} onTouchEnd={e => {
      if (!touch.current) return;
      const t=e.changedTouches[0], dx=t.clientX-touch.current.x, dy=t.clientY-touch.current.y;
      touch.current=null;
      if (Math.abs(dx)>54 && Math.abs(dx)>Math.abs(dy)*1.5) move(dx<0 ? 1 : -1);
    }}>
      <button className="cc-stage-art" aria-label={theme.name+' '+editor.nickname+' 소개 보기'} onClick={() => onProfile(id)}>
        <EditorPortrait key={id} large editorId={id} src={portraitOf(id) ?? editor.image} />
      </button>
      <div className="cc-stage-copy" aria-live="polite">
        <div className="cc-kicker">{editor.nickname}<i />{editor.role}</div>
        <h1>{theme.name}
          {theme.ink && <svg aria-hidden viewBox="0 0 190 80"><path key={id} d={theme.ink} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" pathLength="1" /></svg>}
        </h1>
        <p>{hookOf(id)}</p>
        <Greeting key={id} editor={editor} />
        {story && <button className="cc-feature-story" onClick={() => onStory(story.id)}>
          <span>오늘의 픽</span><b>{story.headline}</b><ArrowUpRight size={17} aria-hidden />
        </button>}
        <div className="cc-stage-actions">
          {story && <button className="cc-start" aria-label={theme.name+' '+editor.nickname+(returning?' 대화 이어가기':' 대화 시작하기')} onClick={() => onStart(id,story.id)}>
            <MessageCircle size={19} fill="currentColor" aria-hidden />{returning ? '이어서 대화하기' : josa(theme.name, '와/과')+' 대화하기'}
          </button>}
          {!story && stories.length > 0 && <button className="cc-start" onClick={onBrowse}>기사 고르기</button>}
          <button className="cc-about" onClick={() => onProfile(id)}>프로필 보기</button>
          <button className="cc-like" aria-pressed={liked} aria-label={theme.name+' '+editor.nickname+' 좋아요'} onClick={() => onLike(id)}>
            <Heart size={21} fill={liked ? 'currentColor' : 'none'} aria-hidden />
          </button>
        </div>
      </div>
      {choices.length>1 && <div className="cc-arrows">
        <button onClick={() => move(-1)} aria-label="이전 에디터"><ChevronLeft size={21}/></button>
        <button onClick={() => move(1)} aria-label="다음 에디터"><ChevronRight size={21}/></button>
      </div>}
    </div>
    <div className="cc-lineup">
      <div className="cc-options" role="group" aria-label="에디터 선택">
        {choices.map(e => <button key={e.id} aria-pressed={id===e.id} onClick={() => onSelect(e.id)}>
          <EditorPortrait editorId={e.id} src={portraitOf(e.id) ?? e.image} size={58} />
          <span><b>{editorName(e)}</b><small>{e.nickname}</small></span>
        </button>)}
      </div>
      {filter}
    </div>
  </section>;
}

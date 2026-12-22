import { Bookmark, ChevronRight, Heart, Search, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { EditorPortrait } from '@/entities/editor';
import { CAST, OPEN_CAST } from '../lib/cast';
import { ExampleConversations } from './ExampleConversations';
import { EditorStage } from './EditorStage';
import { hookOf, portraitOf } from '../lib/editorScript';
import type { ChatStory, EditorTopics } from '../types';

const guide = OPEN_CAST.find(e => e.guide);
const soon = CAST.filter(e => e.soon);

interface Props {
  stories: ChatStory[];
  topics: EditorTopics;
  saved: string[];
  likes: string[];
  onLike: (id: string) => void;
  onSave: (id: string) => void;
  onProfile: (editor: string) => void;
  onStory: (id: string) => void;
  onStart: (editor: string, id: string) => void;
  hasChat: (editor: string, id: string) => boolean;
  selected: string;
  onSelect: (id: string) => void;
}

export function TalkHome({ stories, topics, saved, likes, onLike, onSave, onProfile, onStory, onStart, hasChat, selected, onSelect }: Props) {
  const search = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const results = stories.filter(s => [s.headline, s.category, s.deck].some(x => x.toLowerCase().includes(needle)));
  return (
    <>
      <EditorStage stories={stories} topics={topics} likes={likes} onLike={onLike} onStart={onStart}
        hasChat={hasChat} onProfile={onProfile} onStory={onStory} onBrowse={() => search.current?.focus()} selected={selected} onSelect={onSelect} />
      {guide && (
        <div className="cc-guide">
          <button onClick={() => onProfile(guide.id)}>
            <EditorPortrait editorId={guide.id} src={guide.image} size={52} />
            <span><b>길잡이 펭귄</b> {hookOf(guide.id)}</span><ChevronRight size={19} aria-hidden />
          </button>
          <button className="cc-like" aria-label="펭귄 좋아요" aria-pressed={likes.includes(guide.id)} onClick={() => onLike(guide.id)}><Heart size={18} fill={likes.includes(guide.id) ? 'currentColor' : 'none'} aria-hidden /></button>
        </div>
      )}
      <ExampleConversations stories={stories} topics={topics} onStart={onStart} />
      <section aria-label="기사로 대화 시작하기">
        <div className="cc-heading cc-news-heading">
          <h2>오늘의 이야기</h2>
          <label className="cc-find"><Search size={17} aria-hidden /><input ref={search} aria-label="오늘 기사 검색" placeholder="기사 검색" value={query} onChange={e => setQuery(e.target.value)} />
            {query && <button onClick={() => setQuery('')} aria-label="검색 지우기"><X size={16} /></button>}
          </label>
        </div>
        <ul className="cc-news">
          {results.map((st, i) => <li key={st.id}>
            <button onClick={() => onStory(st.id)}>
              <em aria-hidden>{String(i+1).padStart(2,'0')}</em>
              {st.photo && <span className="cc-thumb" style={{ backgroundImage: `url("${st.photo}")` }} />}
              <span><small>{st.category || '오늘의 기사'}</small><b>{st.headline}</b></span>
            </button>
            <button aria-pressed={saved.includes(st.id)} aria-label={st.headline + ' 저장'} onClick={() => onSave(st.id)}>
              <Bookmark size={19} fill={saved.includes(st.id) ? 'currentColor' : 'none'} aria-hidden />
            </button>
          </li>)}
        </ul>
        {!results.length && <p className="cc-empty">{stories.length ? '일치하는 기사가 없어요. 다른 단어로 찾아보세요.' : '새 지면을 준비 중이에요. 잠시 후 다시 확인해 주세요.'}</p>}
      </section>
      {!!soon.length && <details className="cc-soon"><summary>곧 만날 에디터 {soon.length}명</summary>
        <div>{soon.map(e => <span key={e.id}><EditorPortrait editorId={e.id} src={portraitOf(e.id) ?? e.image} size={52} className="cc-face" />{e.nickname}</span>)}</div>
      </details>}
    </>
  );
}

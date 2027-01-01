import { ArrowUpRight } from 'lucide-react';
import { OPEN_CAST } from '../lib/cast';
import { SceneInvitation } from './SceneInvitation';
import { ExampleConversations } from './ExampleConversations';
import { EditorBriefing } from './EditorBriefing';
import { EditorStage } from './EditorStage';
import type { ChatStory, EditorTopics, TalkPicks, TalkScene } from '../types';

const editors = OPEN_CAST.filter(editor => !editor.guide);
const guide = OPEN_CAST.find(editor => editor.guide);

interface Props {
  stories: ChatStory[];
  topics: EditorTopics;
  picks: TalkPicks;
  /** 고른 문장(순서)으로 대화방을 연다. */
  onPick: (editor: string, index: number) => void;
  likes: string[];
  onPrepare: (editor: string, question: string) => void;
  onLike: (id: string) => void;
  onProfile: (editor: string) => void;
  onStory: (id: string) => void;
  onStart: (editor: string, id: string) => void;
  hasChat: (editor: string, id: string) => boolean;
  selected: string;
  onSelect: (id: string) => void;
  scene: TalkScene;
  onScene: (scene: TalkScene) => void;
}

export function TalkHome({ stories, topics, picks, onPick, likes, onPrepare, onLike, onProfile, onStory, onStart, hasChat, selected, onSelect, scene, onScene }: Props) {
  const editor = editors.find(item => item.id === selected) ?? editors.find(item => topics[item.id]) ?? editors[0];

  return (
    <>
      <EditorStage editor={editor} editors={editors} liked={likes.includes(editor.id)}
        onLike={onLike} onProfile={onProfile}
        onSelect={onSelect} scene={scene} onScene={onScene} />
      <div className={stories.length ? 'cc-home-start' : 'cc-home-start cc-home-start-single'}>
        <SceneInvitation key={editor.id} editor={editor} onPrepare={onPrepare} />
        <EditorBriefing picks={picks[editor.id] ?? []} onPick={index => onPick(editor.id, index)} stories={stories} topics={topics} editor={editor} hasChat={hasChat} onStory={onStory} onStart={onStart} />
      </div>
      <div className="cc-home-links">
        <ExampleConversations stories={stories} topics={topics} onStart={onStart} />
        {guide && <button className="cc-home-guide" onClick={() => onProfile(guide.id)}>
          길잡이 펭귄 <ArrowUpRight size={15} aria-hidden />
        </button>}
      </div>
    </>
  );
}

import { useId } from 'react';
import { ChevronRight } from 'lucide-react';
import { EditorPortrait } from '@/entities/editor';
import { josa } from '@/shared/lib/content/josa';
import type { ChatStory } from '../types';
import { castOf } from '../lib/cast';
import { portraitOf } from '../lib/editorScript';
import { designs, editorName } from '../lib/editorTheme';
import { perspectivesOf } from '../lib/storyPerspectives';

interface Props {
  story: ChatStory;
  hasChat: (editor: string) => boolean;
  onStart: (editor: string) => void;
  onGuide: () => void;
}

export function StoryPerspectives({ story, hasChat, onStart, onGuide }: Props) {
  const listId = useId();
  return (
    <section className="cc-perspectives" aria-label="에디터별 관점">
      <h2>한 기사, 네 가지 시선</h2>
      <ul>
        {perspectivesOf(story).map(({ editor, label, question, excerpt }) => {
          const member = castOf(editor);
          if (!member) return null;
          const name = editorName(member);
          return (
            <li key={editor}>
              <button aria-label={josa(name, '와/과') + (hasChat(editor) ? ' 대화 이어가기' : ' 대화하기')}
                aria-describedby={`${listId}-${editor}`} onClick={() => onStart(editor)}>
                <EditorPortrait className="cc-face" editorId={editor} src={portraitOf(editor) ?? member.image} size={42} />
                <span className="cc-perspective-body">
                  <span className="cc-perspective-byline">
                    <strong style={{ color: designs[editor]?.accent }}>{name}</strong>
                    <span>{label}</span>
                  </span>
                  <span className="cc-perspective-caption">{excerpt ? '기사 요약에서' : '추천 질문'}</span>
                  <span className="cc-perspective-line" id={`${listId}-${editor}`}>{excerpt ?? question}</span>
                </span>
                <ChevronRight size={18} aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      <button className="cc-perspective-guide" onClick={onGuide}>길잡이 펭귄과 대화하기 <ChevronRight size={15} aria-hidden /></button>
    </section>
  );
}

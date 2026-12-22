import { ChevronRight } from 'lucide-react';
import { EditorPortrait } from '@/entities/editor';
import { OPEN_CAST } from '../lib/cast';
import { portraitOf } from '../lib/editorScript';
import { EDITOR_PROFILES } from '../lib/editorProfiles';
import { editorName } from '../lib/editorTheme';

export function EditorProfileNotes({ editorId }: { editorId: string }) {
  const profile = EDITOR_PROFILES[editorId];
  if (!profile) return null;
  return (
    <>
      <section className="cc-profile-notes" aria-label="에디터가 뉴스를 보는 법">
        <h2>뉴스를 보는 법</h2>
        <p>{profile.approach}</p>
        <ul aria-label="주로 함께 읽는 주제">{profile.topics.map(topic => <li key={topic}>{topic}</li>)}</ul>
      </section>
      <section className="cc-profile-sample" aria-label="한 문답 미리보기">
        <h2>한 문답 미리보기</h2>
        <dl>
          <dt>{profile.question}</dt>
          <dd>{profile.answer}</dd>
        </dl>
      </section>
    </>
  );
}

export function OtherEditorProfiles({ editorId, onSelect }: { editorId: string; onSelect: (id: string) => void }) {
  return (
    <section className="cc-other-profiles" aria-label="다른 에디터 소개">
      <h2>다른 에디터도 만나보기</h2>
      <ul>
        {OPEN_CAST.filter(editor => !editor.guide && editor.id !== editorId).map(editor => (
          <li key={editor.id}>
            <button onClick={() => onSelect(editor.id)} aria-label={editorName(editor) + ' 프로필 보기'}>
              <EditorPortrait editorId={editor.id} src={portraitOf(editor.id) ?? editor.image} size={34} className="cc-face" active={false} />
              <span><b>{editorName(editor)}</b><small>{editor.nickname}</small></span>
              <ChevronRight size={15} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

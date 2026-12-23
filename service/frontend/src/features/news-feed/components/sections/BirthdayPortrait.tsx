import { designs, EditorPortrait, scenePortraits } from '@/entities/editor';
import s from './BirthdayPortrait.module.css';

export function BirthdayPortrait({ id }: { id: string }) {
  const theme = designs[id];
  const scene = scenePortraits[id];
  return <span className={s.frame} style={{ backgroundColor: theme.tint, color: theme.accent }} aria-hidden>
    <EditorPortrait key={id} editorId={id} large active={!scene} src={scene ?? `/characters/${id}.webp`} />
    <span className={s.light} />
    <svg viewBox="0 0 192 76" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path key={id} pathLength="1" d={theme.ink} />
    </svg>
  </span>;
}

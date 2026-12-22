import { useRef, useState, type CSSProperties } from 'react';
import { Flower2, Heart, MessageCircle, Pause, Play, Snowflake } from 'lucide-react';
import { EditorPortrait } from '@/entities/editor';
import type { CastMember } from '../lib/cast';
import { hookOf, portraitOf } from '../lib/editorScript';
import type { TalkScene } from '../types';
import { designs, editorName } from '../lib/editorTheme';
import { Greeting } from './Greeting';

const scenePortraits: Record<string, string> = {
  haeun: '/characters/scenes/haeun-snow-village.webp',
  junseo: '/characters/scenes/junseo-winter-station.webp',
  soyul: '/characters/scenes/soyul-cherry-bookshop.webp',
};
const particles = Array.from({ length: 17 }, (_, i): CSSProperties => ({
  '--particle-y': `${(i * 31 + 5) % 99}%`,
  '--particle-x': `${(i * 43 + 4) % 100}%`,
  '--particle-size': `${4 + (i * 3) % 9}px`,
  '--particle-speed': `${8 + (i * 7) % 11}s`,
  '--particle-delay': `-${(i * 19) % 131 / 10}s`,
  '--particle-drift': `${i % 2 === 0 ? 52 : -45}px`,
} as CSSProperties));

interface StageProps {
  editor: CastMember;
  editors: CastMember[];
  liked: boolean;
  onLike: (id: string) => void;
  onProfile: (editor: string) => void;
  onSelect: (id: string) => void;
  scene: TalkScene;
  onScene: (scene: TalkScene) => void;
}

export function EditorStage({ editor, editors, liked, onLike, onProfile, onSelect, scene, onScene }: StageProps) {
  const [effectsPaused, setEffectsPaused] = useState(false);
  const touch = useRef<{x:number;y:number} | null>(null);
  const move = (delta: number) => onSelect(editors[(editors.indexOf(editor) + delta + editors.length) % editors.length].id);
  const id = editor.id;
  const scenePortrait = scenePortraits[id];
  const theme = designs[id] ?? {name:editor.nickname, accent:'#d7b7ff', tint:'#38234f', ink:''};
  return <section className="cc-showcase" aria-label="오늘의 AI 에디터" style={{'--accent':theme.accent,'--tint':theme.tint} as CSSProperties}>
    <div className="cc-stage-cover" data-illustrated={!!scenePortrait} data-paused={effectsPaused}
      onPointerMove={e => {
        if (!scenePortrait || effectsPaused || e.pointerType !== 'mouse'
          || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const stage = e.currentTarget;
        const bounds = stage.getBoundingClientRect();
        stage.style.setProperty('--scene-x', `${(e.clientX - bounds.left - bounds.width / 2) / bounds.width * 24}px`);
        stage.style.setProperty('--scene-y', `${(e.clientY - bounds.top - bounds.height / 2) / bounds.height * 16}px`);
      }} onPointerLeave={e => {
        e.currentTarget.style.removeProperty('--scene-x');
        e.currentTarget.style.removeProperty('--scene-y');
      }} onTouchStart={e => {
      const t = e.touches[0];
      touch.current = e.touches.length === 1 ? {x:t.clientX,y:t.clientY} : null;
    }} onTouchEnd={e => {
      if (!touch.current) return;
      const t=e.changedTouches[0], dx=t.clientX-touch.current.x, dy=t.clientY-touch.current.y;
      touch.current=null;
      if (Math.abs(dx)>54 && Math.abs(dx)>Math.abs(dy)*1.5) move(dx<0 ? 1 : -1);
    }}>
      <button className="cc-stage-art" aria-label={theme.name+' '+editor.nickname+' 소개 보기'} onClick={() => onProfile(id)}>
        <EditorPortrait key={id} large editorId={id} active={!scenePortrait} src={scenePortrait ?? portraitOf(id) ?? editor.image} />
      </button>
      <div className="cc-scene-effects" data-paused={effectsPaused} aria-hidden>
        {particles.map((style, i) => <i key={i} style={style} />)}
      </div>
      <div className="cc-scene-options" role="group" aria-label="장면 효과">
        <button type="button" aria-pressed={scene === 'spring'} onClick={() => onScene('spring')}>
          <Flower2 size={15} aria-hidden /> 벚꽃
        </button>
        <button type="button" aria-pressed={scene === 'winter'} onClick={() => onScene('winter')}>
          <Snowflake size={15} aria-hidden /> 첫눈
        </button>
        <button type="button" className="cc-scene-pause" aria-label={effectsPaused ? '장면 효과 재생' : '장면 효과 일시 정지'}
          onClick={() => setEffectsPaused(!effectsPaused)}>
          {effectsPaused ? <Play size={15} aria-hidden /> : <Pause size={15} aria-hidden />}
        </button>
      </div>
      <div className="cc-stage-copy" aria-live="polite">
        <div className="cc-kicker">{editor.nickname}<i />{editor.role}</div>
        <h1>{theme.name}
          {theme.ink && <svg aria-hidden viewBox="0 0 190 80"><path key={id} d={theme.ink} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" pathLength="1" /></svg>}
        </h1>
        <p>{hookOf(id)}</p>
        <div className="cc-stage-actions">
          <a className="cc-start" href="#talk-choices">
            <MessageCircle size={19} aria-hidden />이야기 고르기
          </a>
          <button className="cc-about" onClick={() => onProfile(id)}>프로필 보기</button>
          <button className="cc-like" aria-pressed={liked} aria-label={theme.name+' '+editor.nickname+' 좋아요'} onClick={() => onLike(id)}>
            <Heart size={21} fill={liked ? 'currentColor' : 'none'} aria-hidden />
          </button>
        </div>
      </div>
      {editor.voice && <div className="cc-scene-greeting">
        <Greeting key={id} editor={editor} inScene />
      </div>}
    </div>
    <div className="cc-lineup">
      <div className="cc-options" role="group" aria-label="에디터 선택">
        {editors.map(e => <button key={e.id} aria-pressed={id===e.id} onClick={() => onSelect(e.id)}>
          <EditorPortrait editorId={e.id} src={portraitOf(e.id) ?? e.image} size={58} />
          <span><b>{editorName(e)}</b><small>{e.nickname}</small></span>
        </button>)}
      </div>
    </div>
  </section>;
}

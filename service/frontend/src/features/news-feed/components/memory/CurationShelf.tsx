'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import { seriesCounts } from './data/seriesCounts';
import { CURATION_CATEGORIES as sections, INTERESTS, REGIONS, TEAMS, curations, type Curation, type InterestId, type RegionId, type TeamId } from './data/curations';
import { saveCurationProfile, useCurationProfile, type CurationProfile } from './lib/curationProfile';
import c from './curation.module.css';
import catalog from './collectionIndex.module.css';
import print from './collectionPicker.module.css';

const label = <T extends string>(list: readonly [T, string][], id: T | null) => list.find(([key]) => key === id)?.[1] ?? '';
/** 받침 유무로 조사 고르기(을/를, 은/는). */
const josa = (word: string, withBatchim: string, without: string) => { const code = word.charCodeAt(word.length - 1) - 0xac00; return code >= 0 && code <= 11171 && code % 28 ? withBatchim : without; };
const teamName = (id: TeamId | null) => TEAMS.find(team => team.id === id)?.name ?? '';

/** 표지 스프라이트(features·covers)는 선반이 화면에 가까워질 때까지 받지 않는다 — /timemachine 첫 화면에서는 둘 다 접힌 선반(약 800px 아래)에 있어 첫 로딩 대역폭을 1.2MB 넘게 먹었다. 여유 100px만 둬서 첫 화면에서는 아직 받지 않고, 스크롤로 선반이 다가오면 미리 받기 시작한다. */
function useNearView<T extends HTMLElement>(margin = '100px 0px') {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    if (typeof IntersectionObserver === 'undefined') {
      const timer = window.setTimeout(() => setNear(true), 0);
      return () => window.clearTimeout(timer);
    }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setNear(true); io.disconnect(); }
    }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [near, margin]);
  return [ref, near] as const;
}

/** 오른쪽 아래 상징 — 해마다 주제는 날짜, 나머지는 첫 해(태어난 해가 있으면 그때 나이). */
const mark = (item: Curation, born: number | null) => {
  if (item.kind === 'yearly') return item.days[0].slice(5).replace('-', '.');
  const first = Number(item.days[0].slice(0, 4));
  return born && first >= born ? `${first} · ${first - born}살` : String(first);
};

// covers.webp의 4×4 인쇄 순서. 구단은 글러브와 응원석 표지를 나눠 쓴다.
const covers: Record<string, number> = {
  'cur-christmas': 0, 'cur-car': 1, 'cur-seoul': 2, 'cur-ai': 3,
  'cur-snack': 4, 'cur-seollal': 5, 'cur-chuseok': 6, 'cur-baseball': 7,
  'cur-books': 8, 'cur-movies': 9, 'cur-drama': 10, 'cur-baduk': 11,
  'cur-ramen': 12, 'cur-busan': 13,
};
const spreads = ['cur-movies', 'cur-drama', 'cur-baseball', 'cur-seoul'];

function Card({ item, born, featured = false, describe = false, art = true }: { item: Curation; born: number | null; featured?: boolean; describe?: boolean; art?: boolean }) {
  const spread = featured ? spreads.indexOf(item.id) : -1;
  const index = spread >= 0 ? spread : covers[item.id] ?? (14 + Math.max(0, TEAMS.findIndex(t => t.id === item.team)) % 2);
  const columns = spread >= 0 ? 2 : 4;
  // 인접한 표지의 가장자리 1%가 노출되지 않도록 각 칸 안쪽을 쓴다.
  const position = (cell: number, scale: number) => (scale * (cell + .5) - 50) / (scale * columns - 100) * 100;
  const height = featured && spread < 0 ? 204 : 102;
  const title = born && item.kind === 'yearly' ? `${born}년생의 ${item.title.replace(/는 어땠을까$/, '')}` : item.title;
  const age = born ? item.days.map(day => Number(day.slice(0, 4)) - born).find(n => n >= 0) : undefined;
  return <li className={c.card}>
    <Link href={`/timemachine/topic/${item.id}`} className={c.cardLink} aria-label={`${title} 펼쳐 보기`}>
      <span aria-hidden="true" className={c.poster} data-scene={item.interest} data-spread={spread}
        style={art ? {
          backgroundImage: `url(/timemachine/${spread >= 0 ? 'features' : 'covers'}.webp)`,
          backgroundSize: `${102 * columns}% ${height * columns}%`,
          backgroundPosition: `${position(index % columns, 102)}% ${position(Math.floor(index / columns), height)}%`,
        } : undefined}>
        {spread === 0 && <><b className={c.sign}>극 장</b><i className={c.reel} /><i className={c.reel} /></>}
        {!featured && item.interest === 'car' && <><i className={c.hub} /><i className={c.hub} /></>}
        {!featured && <small>{mark(item, born)}</small>}
      </span>
      <span className={c.caption}>
        <strong className={c.title}>{title}</strong>
        {describe && <span className={catalog.description}>{item.blurb}</span>}
        {featured && <span className={c.summary}>{item.blurb}</span>}
        <span className={c.sub}>글 {seriesCounts[item.id]}편 · 지면 {item.days.length}장{age !== undefined ? ` · ${age}살부터` : ''}</span>
      </span>
    </Link>
  </li>;
}

/** 준비 중인 주제 자리(데이터가 아직 없는 지역·관심사). */
function Pending({ title }: { title: string }) {
  return <li className={c.card}><div className={c.pending}><span className={c.cover}><em>준비 중</em></span><strong className={c.title}>{title}</strong><span className={c.sub}>지면을 고르는 중이에요</span></div></li>;
}

/** 가로로 넘기는 한 줄. */
function Row({ title, kicker, items, born, pending, art = true }: { title: string; kicker?: string; items: readonly Curation[]; born: number | null; pending?: string[]; art?: boolean }) {
  const track = useRef<HTMLUListElement>(null);
  const slide = (dir: number) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.8, behavior: 'smooth' });
  if (!items.length && !pending?.length) return null;
  return <section className={c.row}>
    <div className={c.rowHead}>
      <div>{kicker && <span className={c.kicker}>{kicker}</span>}<h3>{title}</h3></div>
      <div className={c.rowTools}>
        <button type="button" className={c.nav} aria-label="이전" onClick={() => slide(-1)}><ChevronLeft size={18} /></button>
        <button type="button" className={c.nav} aria-label="다음" onClick={() => slide(1)}><ChevronRight size={18} /></button>
      </div>
    </div>
    <ul ref={track} className={c.track}>
      {items.map(item => <Card key={item.id} item={item} born={born} art={art} />)}
      {pending?.map(name => <Pending key={name} title={name} />)}
    </ul>
  </section>;
}

function stampArt(id: InterestId) {
  const cell = covers[id === 'holiday' ? 'cur-seollal' : 'cur-' + id];
  return { backgroundPosition: `${(cell % 4) * 100 / 3}% ${Math.floor(cell / 4) * 100 / 3}%` };
}

/** 취향 고르기 — 좋아하는 것, 태어난 해, 고향, 응원 구단. */
function Picker({ initial, onDone, onCancel, illustrated = false }: { illustrated?: boolean; initial: CurationProfile | null; onDone: (profile: CurationProfile) => void; onCancel?: () => void }) {
  const ui = illustrated ? print : c;
  const [interests, setInterests] = useState<InterestId[]>(initial?.interests ?? []);
  const [bornText, setBornText] = useState(initial?.born ? String(initial.born) : '');
  const [home, setHome] = useState<RegionId | null>(initial?.home ?? null);
  const [team, setTeam] = useState<TeamId | null>(initial?.team ?? null);
  const toggle = (id: InterestId) => setInterests(list => list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
  const bornNum = Number(bornText);
  const born = bornText.length === 4 && bornNum >= 1920 && bornNum <= 2026 ? bornNum : null;
  const teams = home ? [...TEAMS].sort((a, b) => Number(b.region === home) - Number(a.region === home)) : TEAMS;
  return <div className={ui.picker}>
    <div className={ui.pickHead}>
      <span className={ui.kicker}>나만의 시간 선반</span>
      <h3>좋아하는 것을 고르면, 그 시간을 엮어 드려요</h3>
    </div>
    <fieldset className={ui.step}>
      <legend>좋아하는 것 <small>여러 개 고를 수 있어요</small></legend>
      <div className={illustrated ? print.stamps : ui.pills}>
        {INTERESTS.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={interests.includes(id)} onClick={() => toggle(id)}>
            {illustrated && <span aria-hidden="true" className={print.art} style={stampArt(id)} />}
            {interests.includes(id) && <Check aria-hidden="true" size={14} />}
            {name}
          </button>
        ))}
      </div>
    </fieldset>
    <div className={ui.stepRow}>
      <fieldset className={ui.step}>
        <legend>태어난 해{illustrated && <small>선택</small>}</legend>
        <input className={ui.year} value={bornText} onChange={event => setBornText(event.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" placeholder="1988" aria-label="태어난 해" />
      </fieldset>
      <fieldset className={ui.step}>
        <legend>고향{illustrated && <small>선택</small>}</legend>
        <div className={ui.pills}>{REGIONS.map(([id, name]) => <button key={id} type="button" aria-pressed={home === id} onClick={() => setHome(home === id ? null : id)}>{name}</button>)}</div>
      </fieldset>
    </div>
    {interests.includes('baseball') && <fieldset className={ui.step}>
      <legend>응원하는 구단 {home && <small>고향 구단을 앞에 두었어요</small>}</legend>
      <div className={ui.pills}>{teams.map(item => <button key={item.id} type="button" aria-pressed={team === item.id} onClick={() => setTeam(team === item.id ? null : item.id)}>{item.name}</button>)}</div>
    </fieldset>}
    <div className={ui.pickFoot}>
      {illustrated && <span className={print.count} aria-live="polite">관심사 <b>{interests.length}</b>개 선택</span>}
      {onCancel && <button type="button" className={ui.ghost} onClick={onCancel}>취소</button>}
      <button type="button" className={ui.primary} disabled={!interests.length} onClick={() => onDone({ interests, born, home, team: interests.includes('baseball') ? team : null })}>내 선반 만들기 <ArrowRight size={15} /></button>
    </div>
  </div>;
}

/** 초개인화 주제 큐레이션 — 취향·나이·고향·구단으로 선반을 엮는다. */
export function CurationShelf() {
  const profile = useCurationProfile();
  const [editing, setEditing] = useState(false);
  const [paused, setPaused] = useState(false);
  const [rootRef, art] = useNearView<HTMLDivElement>();
  if (editing) {
    return <div className={c.root} ref={rootRef}>
      <Picker initial={profile} onCancel={() => setEditing(false)} onDone={next => { saveCurationProfile(next); setEditing(false); }} />
      <Row title="먼저 둘러보기" items={curations.filter(item => !item.team && !item.region || item.id === 'cur-seoul').slice(0, 8)} born={null} art={art} />
      <p className={c.fine}>표지 삽화는 AI로 제작했습니다. 취향은 이 기기에만 저장됩니다.</p>
    </div>;
  }
  const { interests, born, home, team } = profile ?? { interests: ['movies', 'drama'] as InterestId[], born: null, home: null, team: null };
  const mine = curations.filter(item => interests.includes(item.interest) && !item.team && (!item.region || item.region === 'seoul' && interests.includes('seoul')));
  const myTeam = team ? curations.filter(item => item.team === team) : [];
  const homeItems = home ? curations.filter(item => item.region === home && !item.team) : [];
  const homeTeams = home && !team && interests.includes('baseball') ? curations.filter(item => item.team && item.region === home) : [];
  const shown = new Set([...mine, ...myTeam, ...homeItems, ...homeTeams].map(item => item.id));
  const rest = curations.filter(item => !shown.has(item.id) && !item.team && !(item.region && item.region !== 'seoul'));
  const likes = interests.map(id => label(INTERESTS, id)).slice(0, 3).join('·') + (interests.length > 3 ? ' 등' : '');
  const who = [home && home !== 'etc' ? `${label(REGIONS, home)}에서 자란` : '', born ? `${born}년생` : ''].filter(Boolean).join(' ');
  return <div className={c.root} data-paused={paused} ref={rootRef}>
    <div className={c.hello}>
      <h3>{profile ? `${who ? who + ', ' : ''}${likes}${josa(likes, '을', '를')} 좋아하는 당신에게` : '영화와 드라마'}</h3>
      <div className={c.actions}>
        <button type="button" className={c.motion} onClick={() => setPaused(!paused)}>움직임 {paused ? '켜기' : '끄기'}</button>
        <button type="button" onClick={() => setEditing(true)}><Pencil size={14} /> 취향 {profile ? '바꾸기' : '고르기'}</button>
      </div>
    </div>
    <ul className={c.features}>
      {mine.slice(0, 2).map(item => <Card key={item.id} item={item} born={born} featured art={art} />)}
    </ul>
    <Row title="내가 고른 다른 주제" items={mine.slice(2)} born={born} art={art} />
    {(myTeam.length > 0 || (home && home !== 'etc')) && <Row kicker="내 고향 · 내 팀"
      title={[home && home !== 'etc' ? `${label(REGIONS, home)}의 시간` : '', team ? `${teamName(team)}와 함께한 날들` : ''].filter(Boolean).join(', ')}
      items={[...myTeam, ...homeItems, ...homeTeams]} born={born} art={art}
      pending={home && home !== 'etc' && home !== 'seoul' && !homeItems.length ? [`${label(REGIONS, home)}${josa(label(REGIONS, home), '은', '는')} 어떻게 변했나`] : undefined} />}
    <Row title="다른 주제 둘러보기" items={rest} born={born} art={art} />
    <p className={c.fine}>표지 삽화는 AI로 제작했습니다. 취향은 이 기기에만 저장됩니다.</p>
  </div>;
}


type Category = typeof sections[number][0];

function currentCategory(): Category {
  return sections.find(([key]) => key === history.state?.tmCategory)?.[0] ?? 'all';
}

function watchCategory(update: () => void) {
  window.addEventListener('popstate', update);
  window.addEventListener('tm-category', update);
  return () => {
    window.removeEventListener('popstate', update);
    window.removeEventListener('tm-category', update);
  };
}

function setCategory(tmCategory: Category) {
  history.replaceState({ ...history.state, tmCategory }, '');
  window.dispatchEvent(new Event('tm-category'));
}

export function CollectionIndex() {
  const profile = useCurationProfile();
  const [editing, setEditing] = useState(false);
  const category = useSyncExternalStore(watchCategory, currentCategory, () => 'all');
  const [paused, setPaused] = useState(false);
  const priority = (item: Curation) => Number(profile?.interests.includes(item.interest) ?? false)
    + (item.team && item.team === profile?.team ? 4 : 0)
    + (item.region && item.region === profile?.home ? 2 : 0);
  const topics = curations.filter(item => category === 'all' || category === item.category)
    .sort((a, b) => priority(b) - priority(a));

  return <section className={c.root} data-paused={paused} aria-label="주제별 컬렉션">
    <h1 className={catalog.visuallyHidden}>타임머신 컬렉션</h1>
    <div className={catalog.toolbar}>
      <div className={catalog.filters} role="group" aria-label="주제 분류">
        {sections.map(([key, name]) => <button key={key} type="button" aria-pressed={category === key}
          onClick={() => setCategory(key)}>{name}</button>)}
      </div>
      <span className={catalog.count} aria-live="polite">{topics.length}개 주제 · {topics.reduce((sum, item) => sum + seriesCounts[item.id], 0)}편</span>
      <div className={c.actions}>
        <button type="button" className={c.motion} onClick={() => setPaused(!paused)}>움직임 {paused ? '켜기' : '끄기'}</button>
        <button type="button" aria-expanded={editing} onClick={() => setEditing(!editing)}><Pencil size={14}/> 취향 {profile ? '바꾸기' : '고르기'}</button>
      </div>
    </div>
    {editing && <Picker illustrated initial={profile} onCancel={() => setEditing(false)} onDone={next => {
      saveCurationProfile(next);
      setCategory('all');
      setEditing(false);
    }}/>}
    <ul className={catalog.grid}>
      {topics.map(item => <Card key={item.id} item={item} born={profile?.born ?? null} describe />)}
    </ul>
    <p className={catalog.credit}>표지 삽화는 AI로 제작했습니다. 취향은 이 기기에만 저장됩니다.</p>
  </section>;
}

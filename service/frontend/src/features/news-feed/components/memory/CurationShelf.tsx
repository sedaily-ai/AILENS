'use client';
import { useRef, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import { newspaperThumbUrl } from '../birthday/lib/birthdayNewspaper';
import { INTERESTS, REGIONS, TEAMS, curations, type Curation, type InterestId, type RegionId, type TeamId } from './data/curations';
import { saveCurationProfile, useCurationProfile, type CurationProfile } from './lib/curationProfile';
import { CurationArt, CurationArtDefs } from './CurationArt';
import c from './curation.module.css';

const KIND = { change: '시대 순', yearly: '해마다' } as const;
const period = (item: Curation) => item.days.length > 1 ? `${item.days[0].slice(0, 4)}–${item.days[item.days.length - 1].slice(0, 4)}` : item.days[0].slice(0, 4);
const label = <T extends string>(list: readonly [T, string][], id: T | null) => list.find(([key]) => key === id)?.[1] ?? '';
/** 받침 유무로 조사 고르기(을/를, 은/는). */
const josa = (word: string, withBatchim: string, without: string) => { const code = word.charCodeAt(word.length - 1) - 0xac00; return code >= 0 && code <= 11171 && code % 28 ? withBatchim : without; };
const teamName = (id: TeamId | null) => TEAMS.find(team => team.id === id)?.name ?? '';

const EN: Record<InterestId, string> = { car: 'CAR', christmas: 'CHRISTMAS', books: 'BOOKS', seoul: 'CITY', baduk: 'BADUK', snack: 'SNACK', ramen: 'RAMEN', baseball: 'BASEBALL', movies: 'CINEMA', drama: 'DRAMA', ai: 'AI', holiday: 'HOLIDAY' };
/** 오른쪽 아래 상징 — 해마다 주제는 날짜, 나머지는 첫 해(태어난 해가 있으면 그때 나이). */
const mark = (item: Curation, born: number | null) => {
  if (item.kind === 'yearly') return item.days[0].slice(5).replace('-', '.');
  const first = Number(item.days[0].slice(0, 4));
  return born && first >= born ? `${first} · ${first - born}살` : String(first);
};

/** 관심사마다 고유한 색(일러스트 잉크와 같은 바랜 5색) — 고른 항목 태그의 점에 쓴다. */
const HUE: Record<InterestId, string> = {
  car: '#dd7440', christmas: '#d8648f', books: '#e8bd45', seoul: '#3a64a8', baduk: '#3a9a6e', snack: '#e8bd45',
  ramen: '#dd7440', baseball: '#3a9a6e', movies: '#3a64a8', drama: '#d8648f', ai: '#3a64a8', holiday: '#e8bd45',
};
/** 아무것도 안 골랐을 때 — 위 새벽빛(산호·분홍·파랑)의 잔광. */
/** 앨범 표지 같은 정사각 카드 — 사진 위에 실제 지면이 겹쳐 있다. */
function Card({ item, born, onOpen }: { item: Curation; born: number | null; onOpen: () => void }) {
  const fan = item.days.slice(-3);
  const firstAge = born ? item.days.map(day => Number(day.slice(0, 4)) - born).find(age => age >= 0) : undefined;
  const title = born && item.kind === 'yearly' ? `${born}년생의 ${item.title.replace(/는 어땠을까$/, '')}` : item.title;
  return <li className={c.card}>
    <button type="button" onClick={onOpen} aria-label={`${title} 펼쳐 보기`}>
      <span className={c.cover}>
        <CurationArt interest={item.interest} label={`${EN[item.interest]} · ${period(item).replace('–', '→')}`} mark={mark(item, born)} />
        <span className={c.fan} aria-hidden="true">
          {fan.map((day, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={day} src={newspaperThumbUrl(day)} alt="" loading="lazy" draggable={false} style={{ '--i': i - (fan.length - 1) / 2, zIndex: i } as React.CSSProperties}
              onError={event => { event.currentTarget.hidden = true; }} />
          ))}
        </span>
        <span className={c.badge}>{KIND[item.kind]}</span>
        <span className={c.play} aria-hidden="true"><ArrowRight size={18} /></span>
      </span>
      <strong className={c.title}>{title}</strong>
      <span className={c.sub}>{period(item)} · 지면 {item.days.length}장{firstAge !== undefined ? ` · ${firstAge}살부터` : ''}</span>
    </button>
  </li>;
}

/** 준비 중인 주제 자리(데이터가 아직 없는 지역·관심사). */
function Pending({ title }: { title: string }) {
  return <li className={c.card}><div className={c.pending}><span className={c.cover}><em>준비 중</em></span><strong className={c.title}>{title}</strong><span className={c.sub}>지면을 고르는 중이에요</span></div></li>;
}

/** 가로로 넘기는 한 줄. */
function Row({ title, kicker, items, born, onOpen, pending }: { title: string; kicker?: string; items: readonly Curation[]; born: number | null; onOpen: (item: Curation) => void; pending?: string[] }) {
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
      {items.map(item => <Card key={item.id} item={item} born={born} onOpen={() => onOpen(item)} />)}
      {pending?.map(name => <Pending key={name} title={name} />)}
    </ul>
  </section>;
}

/** 취향 고르기 — 좋아하는 것, 태어난 해, 고향, 응원 구단. */
function Picker({ initial, onDone, onCancel }: { initial: CurationProfile | null; onDone: (profile: CurationProfile) => void; onCancel?: () => void }) {
  const [interests, setInterests] = useState<InterestId[]>(initial?.interests ?? []);
  const [bornText, setBornText] = useState(initial?.born ? String(initial.born) : '');
  const [home, setHome] = useState<RegionId | null>(initial?.home ?? null);
  const [team, setTeam] = useState<TeamId | null>(initial?.team ?? null);
  const toggle = (id: InterestId) => setInterests(list => list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
  const bornNum = Number(bornText);
  const born = bornText.length === 4 && bornNum >= 1920 && bornNum <= 2026 ? bornNum : null;
  const teams = home ? [...TEAMS].sort((a, b) => Number(b.region === home) - Number(a.region === home)) : TEAMS;
  return <div className={c.picker}>
    <div className={c.pickHead}>
      <span className={c.kicker}>나만의 시간 선반</span>
      <h3>좋아하는 것을 고르면, 그 시간을 엮어 드려요</h3>
    </div>
    <fieldset className={c.step}>
      <legend>좋아하는 것 <small>여러 개 고를 수 있어요</small></legend>
      <div className={c.pills}>{INTERESTS.map(([id, name]) => <button key={id} type="button" aria-pressed={interests.includes(id)} onClick={() => toggle(id)}>{interests.includes(id) && <Check size={14} />}{name}</button>)}</div>
    </fieldset>
    <div className={c.stepRow}>
      <fieldset className={c.step}>
        <legend>태어난 해</legend>
        <input className={c.year} value={bornText} onChange={event => setBornText(event.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" placeholder="1988" aria-label="태어난 해" />
      </fieldset>
      <fieldset className={c.step}>
        <legend>고향</legend>
        <div className={c.pills}>{REGIONS.map(([id, name]) => <button key={id} type="button" aria-pressed={home === id} onClick={() => setHome(home === id ? null : id)}>{name}</button>)}</div>
      </fieldset>
    </div>
    {interests.includes('baseball') && <fieldset className={c.step}>
      <legend>응원하는 구단 {home && <small>고향 구단을 앞에 두었어요</small>}</legend>
      <div className={c.pills}>{teams.map(item => <button key={item.id} type="button" aria-pressed={team === item.id} onClick={() => setTeam(team === item.id ? null : item.id)}>{item.name}</button>)}</div>
    </fieldset>}
    <div className={c.pickFoot}>
      {onCancel && <button type="button" className={c.ghost} onClick={onCancel}>취소</button>}
      <button type="button" className={c.primary} disabled={!interests.length} onClick={() => onDone({ interests, born, home, team: interests.includes('baseball') ? team : null })}>내 선반 만들기 <ArrowRight size={15} /></button>
    </div>
  </div>;
}

/** 초개인화 주제 큐레이션 — 취향·나이·고향·구단으로 선반을 엮는다. */
export function CurationShelf({ onOpen }: { onOpen: (curation: Curation) => void }) {
  const profile = useCurationProfile();
  const [editing, setEditing] = useState(false);
  if (!profile || editing) {
    return <div className={c.root}>
      <CurationArtDefs />
      <Picker initial={profile} onCancel={profile ? () => setEditing(false) : undefined} onDone={next => { saveCurationProfile(next); setEditing(false); }} />
      <Row title="먼저 둘러보기" items={curations.filter(item => !item.team && !item.region || item.id === 'cur-seoul').slice(0, 8)} born={null} onOpen={onOpen} />
      <p className={c.fine}>목업 · 취향은 이 기기에만 저장 · 사진은 사이트 보유 이미지, 날짜와 설명은 검수 전 예시</p>
    </div>;
  }
  const { interests, born, home, team } = profile;
  const mine = curations.filter(item => interests.includes(item.interest) && !item.team && (!item.region || item.region === 'seoul' && interests.includes('seoul')));
  const myTeam = team ? curations.filter(item => item.team === team) : [];
  const homeItems = home ? curations.filter(item => item.region === home && !item.team) : [];
  const homeTeams = home && !team && interests.includes('baseball') ? curations.filter(item => item.team && item.region === home) : [];
  const shown = new Set([...mine, ...myTeam, ...homeItems, ...homeTeams].map(item => item.id));
  const rest = curations.filter(item => !shown.has(item.id) && !item.team && !(item.region && item.region !== 'seoul'));
  const likes = interests.map(id => label(INTERESTS, id)).slice(0, 3).join('·') + (interests.length > 3 ? ' 등' : '');
  const who = [home && home !== 'etc' ? `${label(REGIONS, home)}에서 자란` : '', born ? `${born}년생` : ''].filter(Boolean).join(' ');
  return <div className={c.root}>
    <CurationArtDefs />
    <div className={c.hello}>
      <div>
        <span className={c.kicker}>나만의 시간 선반</span>
        <h3>{who ? `${who}, ` : ''}{likes}{josa(likes, '을', '를')} 좋아하는 당신의 시간</h3>
        <div className={c.tags}>{interests.map(id => <span key={id}><i style={{ background: HUE[id] }} />{label(INTERESTS, id)}</span>)}{born && <span>{born}년생</span>}{home && <span>{label(REGIONS, home)}</span>}{team && <span>{teamName(team)}</span>}</div>
      </div>
      <button type="button" className={c.ghost} onClick={() => setEditing(true)}><Pencil size={14} /> 취향 바꾸기</button>
    </div>
    <Row kicker="당신을 위해 엮은" title="좋아하는 것들의 시간" items={mine} born={born} onOpen={onOpen} />
    {(myTeam.length > 0 || (home && home !== 'etc')) && <Row kicker="내 고향 · 내 팀"
      title={[home && home !== 'etc' ? `${label(REGIONS, home)}의 시간` : '', team ? `${teamName(team)}와 함께한 날들` : ''].filter(Boolean).join(', ')}
      items={[...myTeam, ...homeItems, ...homeTeams]} born={born} onOpen={onOpen}
      pending={home && home !== 'etc' && home !== 'seoul' && !homeItems.length ? [`${label(REGIONS, home)}${josa(label(REGIONS, home), '은', '는')} 어떻게 변했나`] : undefined} />}
    <Row kicker="더 둘러보기" title="다른 사람들이 펼쳐 본 주제" items={rest} born={born} onOpen={onOpen} />
    <p className={c.fine}>목업 · 취향은 이 기기에만 저장 · 사진은 사이트 보유 이미지, 날짜와 설명은 검수 전 예시</p>
  </div>;
}

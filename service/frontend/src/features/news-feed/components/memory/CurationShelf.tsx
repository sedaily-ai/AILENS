'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import { seriesCounts } from './data/seriesCounts';
import { CURATION_CATEGORIES as sections, INTERESTS, REGIONS, TEAMS, curations, type Curation, type InterestId, type TeamId } from './data/curations';
import { saveCurationProfile, useCurationProfile, type CurationProfile } from './lib/curationProfile';
import { hasTopicFilter, matchesProfile, yearGap } from './lib/topicFilter';
import { coverStyle, covers, spreadOf } from './lib/coverStyle';
import { FilterPanel } from './FilterPanel';
import { Pager } from './Pager';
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

function Card({ item, featured = false, describe = false, art = true }: { item: Curation; featured?: boolean; describe?: boolean; art?: boolean }) {
  const spread = featured ? spreadOf(item) : -1;
  const title = item.title;
  return <li className={c.card}>
    <Link href={`/timemachine/topic/${item.id}`} className={c.cardLink} aria-label={`${title} 펼쳐 보기`}>
      <span aria-hidden="true" className={c.poster} data-scene={item.interest} data-spread={spread}
        style={art ? coverStyle(item, featured) : undefined}>
        {spread === 0 && <><b className={c.sign}>극 장</b><i className={c.reel} /><i className={c.reel} /></>}
        {!featured && item.interest === 'car' && <><i className={c.hub} /><i className={c.hub} /></>}
      </span>
      <span className={c.caption}>
        <strong className={c.title}>{title}</strong>
        {describe && <span className={catalog.description}>{item.blurb}</span>}
        {featured && <span className={c.summary}>{item.blurb}</span>}
        <span className={c.sub}>글 {seriesCounts[item.id]}편 · 지면 {item.days.length}장</span>
      </span>
    </Link>
  </li>;
}

/** 준비 중인 주제 자리(데이터가 아직 없는 지역·관심사). */
function Pending({ title }: { title: string }) {
  return <li className={c.card}><div className={c.pending}><span className={c.cover}><em>준비 중</em></span><strong className={c.title}>{title}</strong><span className={c.sub}>지면을 고르는 중이에요</span></div></li>;
}

/** 가로로 넘기는 한 줄. */
function Row({ title, kicker, items, pending, art = true }: { title: string; kicker?: string; items: readonly Curation[]; pending?: string[]; art?: boolean }) {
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
      {items.map(item => <Card key={item.id} item={item} art={art} />)}
      {pending?.map(name => <Pending key={name} title={name} />)}
    </ul>
  </section>;
}

function stampArt(id: InterestId) {
  const cell = covers[id === 'holiday' ? 'cur-seollal' : 'cur-' + id];
  return { backgroundPosition: `${(cell % 4) * 100 / 3}% ${Math.floor(cell / 4) * 100 / 3}%` };
}

const interestOptions = INTERESTS.map(([id, name]) => ({ id, name, art: stampArt(id) }));
const emptyProfile: CurationProfile = { interests: [], born: null, home: null, team: null };

/** 필터 — 검색 연도, 고향, 관심사, 응원 구단. */
function Picker({ onApply, onCancel }: { onApply: (profile: CurationProfile | null) => void; onCancel: () => void }) {
  const saved = useCurationProfile();
  // 적용을 누르기 전까지는 고른 것을 여기에만 둔다.
  const [draft, setDraft] = useState(saved ?? emptyProfile);
  const { interests, year = null, home, team } = draft;
  const update = (part: Partial<CurationProfile>) => setDraft({ ...draft, ...part });
  const apply = () => {
    const next = hasTopicFilter(draft) || draft.year ? { ...draft, born: null } : null;
    saveCurationProfile(next);
    onApply(next);
  };
  const toggle = (id: InterestId) => update({
    interests: interests.includes(id) ? interests.filter(x => x !== id) : [...interests, id],
    team: id === 'baseball' ? null : team,
  });
  const teams = home ? [...TEAMS].sort((a, b) => Number(b.region === home) - Number(a.region === home)) : TEAMS;
  return <FilterPanel options={interestOptions} selected={interests} onToggle={toggle} year={year} onYear={next => update({ year: next })}
    onReset={() => setDraft(emptyProfile)} onApply={apply} onCancel={onCancel}
    beside={<fieldset className={print.step}>
      <legend>고향<small>선택</small></legend>
      <div className={print.pills}>{REGIONS.map(([id, name]) => <button key={id} type="button" aria-pressed={home === id} onClick={() => update({ home: home === id ? null : id })}>{name}</button>)}</div>
    </fieldset>}>
    {interests.includes('baseball') && <fieldset className={print.step}>
      <legend>응원하는 구단 {home && <small>고향 구단을 앞에 두었어요</small>}</legend>
      <div className={print.pills}>{teams.map(item => <button key={item.id} type="button" aria-pressed={team === item.id} onClick={() => update({ team: team === item.id ? null : item.id })}>{item.name}</button>)}</div>
    </fieldset>}
  </FilterPanel>;
}

/** 초개인화 주제 큐레이션 — 취향·연도·고향·구단으로 선반을 엮는다. */
export function CurationShelf() {
  const profile = useCurationProfile();
  const [editing, setEditing] = useState(false);
  const [rootRef, art] = useNearView<HTMLDivElement>();
  const { year, home, team } = profile ?? emptyProfile;
  const picked = !!profile?.interests.length;
  const byYear = (items: Curation[]) => items.sort((a, b) => yearGap(a, year) - yearGap(b, year));
  const interests: InterestId[] = profile && picked ? profile.interests : ['movies', 'drama'];
  const mine = byYear(curations.filter(item => interests.includes(item.interest) && !item.team && (!item.region || item.region === 'seoul' && interests.includes('seoul'))));
  const myTeam = team ? curations.filter(item => item.team === team) : [];
  const homeItems = home ? curations.filter(item => item.region === home && !item.team) : [];
  const homeTeams = home && !team && interests.includes('baseball') ? curations.filter(item => item.team && item.region === home) : [];
  const shown = new Set([...mine, ...myTeam, ...homeItems, ...homeTeams].map(item => item.id));
  const rest = byYear(curations.filter(item => !shown.has(item.id) && !item.team && !(item.region && item.region !== 'seoul')));
  const likes = interests.map(id => label(INTERESTS, id)).slice(0, 3).join('·') + (interests.length > 3 ? ' 등' : '');
  const who = home && home !== 'etc' ? `${label(REGIONS, home)}에서 자란` : '';
  return <div className={c.root} ref={rootRef}>
    <div className={c.hello}>
      <h3>{picked ? `${who ? who + ', ' : ''}${likes}${josa(likes, '을', '를')} 좋아하는 당신에게` : '영화와 드라마'}</h3>
      <div className={c.actions}>
        <button type="button" aria-expanded={editing} onClick={() => setEditing(!editing)}><Pencil size={14} /> {editing ? '필터 닫기' : '필터'}</button>
      </div>
    </div>
    {editing && <Picker onCancel={() => setEditing(false)} onApply={() => { setEditing(false); rootRef.current?.scrollIntoView(); }} />}
    <ul className={c.features}>
      {mine.slice(0, 2).map(item => <Card key={item.id} item={item} featured art={art} />)}
    </ul>
    <Row title="내가 고른 다른 주제" items={mine.slice(2)} art={art} />
    {(myTeam.length > 0 || (home && home !== 'etc')) && <Row kicker="내 고향 · 내 팀"
      title={[home && home !== 'etc' ? `${label(REGIONS, home)}의 시간` : '', team ? `${teamName(team)}와 함께한 날들` : ''].filter(Boolean).join(', ')}
      items={[...myTeam, ...homeItems, ...homeTeams]} art={art}
      pending={home && home !== 'etc' && home !== 'seoul' && !homeItems.length ? [`${label(REGIONS, home)}${josa(label(REGIONS, home), '은', '는')} 어떻게 변했나`] : undefined} />}
    <Row title="다른 주제 둘러보기" items={rest} art={art} />
  </div>;
}


/** 'mine'은 필터를 적용한 목록이다. 분류 탭을 누르면 풀린다. */
type Category = typeof sections[number][0] | 'mine';

function currentCategory(): Category {
  const saved = history.state?.tmCategory;
  return saved === 'mine' ? saved : sections.find(([key]) => key === saved)?.[0] ?? 'all';
}

function watchCategory(update: () => void) {
  window.addEventListener('popstate', update);
  window.addEventListener('tm-category', update);
  return () => {
    window.removeEventListener('popstate', update);
    window.removeEventListener('tm-category', update);
  };
}

function currentPage(): number {
  const page = history.state?.tmPage;
  return Number.isInteger(page) && page > 0 ? page : 0;
}

// 분류와 페이지를 방문 기록에 두어, 주제를 읽고 뒤로 오면 보던 자리가 그대로 나온다.
function setCategory(tmCategory: Category, tmPage = 0) {
  history.replaceState({ ...history.state, tmCategory, tmPage }, '');
  window.dispatchEvent(new Event('tm-category'));
}

/** PC에서 5열 × 2행이 한 페이지다. */
const TOPICS_PER_PAGE = 10;

const topicsIn = (category: Category, profile: CurationProfile | null) => curations.filter(item => category === 'mine'
  ? !profile || !hasTopicFilter(profile) || matchesProfile(item, profile)
  : category === 'all' || category === item.category);

export function CollectionIndex() {
  const profile = useCurationProfile();
  const [editing, setEditing] = useState(false);
  const category = useSyncExternalStore<Category>(watchCategory, currentCategory, () => 'all');
  const savedPage = useSyncExternalStore(watchCategory, currentPage, () => 0);
  const priority = (item: Curation) => Number(profile?.interests.includes(item.interest) ?? false)
    + (item.team && item.team === profile?.team ? 4 : 0)
    + (item.region && item.region === profile?.home ? 2 : 0);
  const topics = topicsIn(category, profile)
    .sort((a, b) => priority(b) - priority(a) || yearGap(a, profile?.year) - yearGap(b, profile?.year));
  const pageCount = Math.ceil(topics.length / TOPICS_PER_PAGE);
  const page = Math.max(0, Math.min(savedPage, pageCount - 1));
  const goPage = (next: number) => {
    setCategory(category, next);
    document.getElementById('collections')?.scrollIntoView();
  };

  return <section className={c.root} aria-label="주제별 이야기">
    <div className={catalog.toolbar}>
      <div className={catalog.filters} role="group" aria-label="주제 분류">
        {sections.map(([key, name]) => <button key={key} type="button" aria-pressed={category === key}
          onClick={() => setCategory(key)}>{name}</button>)}
      </div>
      <div className={c.actions}>
        <button type="button" aria-expanded={editing} onClick={() => setEditing(!editing)}><Pencil size={14}/> {editing ? '필터 닫기' : '필터'}</button>
      </div>
    </div>
    {editing && <Picker onCancel={() => setEditing(false)} onApply={next => {
      setCategory(hasTopicFilter(next) ? 'mine' : 'all');
      setEditing(false);
      document.getElementById('collections')?.scrollIntoView();
    }} />}
    {!topics.length && <p className={catalog.empty}>조건에 맞는 이야기가 없습니다. 필터를 바꿔 보세요.</p>}
    <ul className={catalog.grid}>
      {topics.slice(page * TOPICS_PER_PAGE, (page + 1) * TOPICS_PER_PAGE)
        .map(item => <Card key={item.id} item={item} describe />)}
    </ul>
    {pageCount > 1 && <Pager label="그때 이야기 페이지" page={page} count={pageCount} onChange={goPage} />}
  </section>;
}

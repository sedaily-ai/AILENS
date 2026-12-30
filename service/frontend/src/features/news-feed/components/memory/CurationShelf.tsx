'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Pencil } from 'lucide-react';
import { seriesCounts } from './data/seriesCounts';
import { CURATION_CATEGORIES as sections, INTERESTS, REGIONS, TEAMS, curations, type Curation, type InterestId } from './data/curations';
import { saveCurationProfile, useCurationProfile, type CurationProfile } from './lib/curationProfile';
import { hasTopicFilter, matchesProfile, yearGap } from './lib/topicFilter';
import { coverStyle, covers } from './lib/coverStyle';
import { FilterPanel } from './FilterPanel';
import { Pager } from './Pager';
import { PreviewShelf } from './PreviewShelf';
import c from './curation.module.css';
import catalog from './collectionIndex.module.css';
import print from './collectionPicker.module.css';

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

function Card({ item, describe = false, art = true }: { item: Curation; describe?: boolean; art?: boolean }) {
  const title = item.title;
  return <li className={c.card}>
    <Link href={`/timemachine/topic/${item.id}`} className={c.cardLink} aria-label={`${title} 펼쳐 보기`}>
      <span aria-hidden="true" className={c.poster} data-scene={item.interest}
        style={art ? coverStyle(item) : undefined}>
        {item.interest === 'car' && <><i className={c.hub} /><i className={c.hub} /></>}
      </span>
      <span className={c.caption}>
        <strong className={c.title}>{title}</strong>
        {describe && <span className={catalog.description}>{item.blurb}</span>}
        <span className={c.sub}>글 {seriesCounts[item.id]}편 · 지면 {item.days.length}장</span>
      </span>
    </Link>
  </li>;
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

/** 타임머신 첫 화면의 이야기 네 편. 나머지는 제목 옆 '더 둘러보기'로 그때 그 시절에서 본다. */
export function CurationShelf() {
  const [rootRef, art] = useNearView<HTMLDivElement>();
  return <div className={c.root} ref={rootRef}>
    <PreviewShelf>
      {curations.slice(0, 4).map(item => <Card key={item.id} item={item} art={art} />)}
    </PreviewShelf>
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
  // 필터를 적용한 목록에서만 순서를 바꾼다. 분류 탭은 저장된 조건과 상관없이 전체를 그대로 보여 준다.
  const filtered = category === 'mine' ? profile : null;
  const priority = (item: Curation) => Number(filtered?.interests.includes(item.interest) ?? false)
    + (item.team && item.team === filtered?.team ? 4 : 0)
    + (item.region && item.region === filtered?.home ? 2 : 0);
  const topics = topicsIn(category, profile)
    .sort((a, b) => priority(b) - priority(a) || yearGap(a, filtered?.year) - yearGap(b, filtered?.year));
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
      setCategory(next ? 'mine' : 'all');
      setEditing(false);
      document.getElementById('collections')?.scrollIntoView();
    }} />}
    {!topics.length && <p className={catalog.empty}>조건에 맞는 이야기가 없습니다. 필터를 바꿔 보세요.</p>}
    <ul className={catalog.grid}>
      {topics.slice(page * TOPICS_PER_PAGE, (page + 1) * TOPICS_PER_PAGE)
        .map(item => <Card key={item.id} item={item} describe />)}
    </ul>
    {pageCount > 1 && <Pager label="그 시절 이야기 페이지" page={page} count={pageCount} onChange={goPage} />}
  </section>;
}

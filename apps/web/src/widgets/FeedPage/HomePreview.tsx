'use client';

import { useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { displayHeadline, lensPath } from '@ailens/domain';
import { ArrowRight, ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, Headphones, MessageCircle, Newspaper, PanelsTopLeft, Video } from 'lucide-react';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { lensFormatFor } from '@/shared/constants/lensPerspectives';
import { useAuth } from '@/features/auth';
import s from './HomePreview.module.css';

const options = { original: '현재', A: 'A', B: 'B', C: 'C' };
type Edition = keyof typeof options;

function subscribe(change: () => void) {
  window.addEventListener('popstate', change);
  window.addEventListener('home-preview', change);
  return () => {
    window.removeEventListener('popstate', change);
    window.removeEventListener('home-preview', change);
  };
}

// 로컬 인터뷰용. 일반 홈과 운영 빌드에서는 기존 화면을 유지한다.
export function useHomePreview() {
  const search = useSyncExternalStore(subscribe, () => window.location.search, () => '');
  const query = new URLSearchParams(search);
  const id = query.get('design');
  const enabled = process.env.NODE_ENV === 'development' && id && Object.hasOwn(options, id);
  const edition = enabled ? id as Edition : 'original';
  const controls = enabled && !query.has('clean') ? (
    <nav className={s.switcher} aria-label="로컬 첫 화면 비교">
      {Object.entries(options).map(([key, label]) => (
        <button key={key} aria-pressed={key === edition} onClick={() => {
          query.set('design', key);
          window.history.pushState(null, '', '?' + query);
          window.dispatchEvent(new Event('home-preview'));
          window.scrollTo(0, 0);
        }}>{label}</button>
      ))}
      <a href={'?design=' + edition + '&clean=1'}>시안만</a>
    </nav>
  ) : null;
  return { edition, controls };
}

const formats = [
  { label: '레터', icon: BookOpen },
  { label: '웹툰', icon: PanelsTopLeft },
  { label: '팟캐스트', icon: Headphones },
  { label: '영상', icon: Video },
];

function Reading({ stories }: { stories: CmsLens[] }) {
  const [page, setPage] = useState(0);
  const story = stories[page] ?? stories[0];
  const lead = story.lenses.find(f => f.label === '레터')?.bullets?.[0]?.split(/(?<=[.!?])\s/)[0];
  const href = lensPath(story);
  return (
    <div className={s.reading}>
      <div className={s.copy}>
        <div className={s.eyebrow}><Newspaper size={17} /> 서울경제 오늘의 한 문장 <i /> {story.date.replaceAll('-', '. ')}</div>
        <div aria-live="polite">
          <h2><Link href={href} prefetch={false}>{displayHeadline(story.headline)}</Link></h2>
          {lead && <p>{lead}</p>}
        </div>
        <div className={s.formats}>
          {story.lenses.map(({ label }, index) => {
            const Icon = formats.find(f => f.label === label)?.icon ?? BookOpen;
            return <Link href={href + '?format=' + lensFormatFor(story.lenses[index], index)} prefetch={false} key={label}>
              <Icon size={17} />{label === '레터' ? '읽기' : label}
            </Link>;
          })}
        </div>
      </div>
      {stories.length > 1 && <div className={s.pager}>
        <button aria-label="이전 기사" onClick={() => setPage((page + stories.length - 1) % stories.length)}><ChevronLeft size={17}/></button>
        {page + 1} / {stories.length}
        <button aria-label="다음 기사" onClick={() => setPage((page + 1) % stories.length)}><ChevronRight size={17}/></button>
      </div>}
    </div>
  );
}

function Ask({ stories }: { stories: CmsLens[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const { isAuthenticated } = useAuth();
  const examples = stories.flatMap(story => {
    const question = story.lenses.find(f => f.question?.endsWith('?'))?.question;
    return question ? [{ story, question }] : [];
  }).slice(0, 2);
  const selected = examples.find(item => item.question === text);
  return (
    <div className={s.ask}>
      <div className={s.eyebrow}><MessageCircle size={16}/> LENS에 물어보기</div>
      <h2>오늘은 무엇이 궁금하세요?</h2>
      <p>{isAuthenticated ? '경제 기사에서 이해하기 어려운 부분을 물어보세요.' : '기사는 바로 읽을 수 있어요. AI와 대화하려면 로그인이 필요해요.'}</p>
      <form action="/chat" method="get">
        <input name="q" ref={input} aria-label="뉴스 질문" placeholder="환율이 오르면 생활비도 늘까요?" value={text} onChange={e => setText(e.target.value)} />
        <button disabled={!text.trim()} aria-label="질문 보내기"><ArrowRight size={20}/></button>
      </form>
      <div className={s.suggestions}>
        {examples.map(({ story, question: q }) => <button key={story.id} onClick={() => { setText(q); input.current?.focus(); }}>{q}</button>)}
      </div>
      {selected && <Link className={s.related} prefetch={false} href={lensPath(selected.story)}>
        관련 기사 읽기 · {displayHeadline(selected.story.headline)} <ArrowUpRight size={15}/>
      </Link>}
    </div>
  );
}

function Index({ stories }: { stories: CmsLens[] }) {
  return (
    <div className={s.index}>
      <div>
        <div className={s.eyebrow}><Newspaper size={17}/> 서울경제 <i/>{stories[0].date.replaceAll('-', '. ')}</div>
        <h2>한눈에 보는 주요 뉴스</h2>
        {stories.map((story, i) => <Link key={story.id} href={lensPath(story)} prefetch={false}>
          <em>0{i + 1}</em><span>{displayHeadline(story.headline)}</span><ArrowUpRight size={18}/>
        </Link>)}
      </div>
      <Link className={s.time} href="/timemachine" prefetch={false}>
        <span>타임머신 <ArrowUpRight size={16}/></span>
        내가 태어난 날,<br/>신문 1면은 어땠을까요?
      </Link>
    </div>
  );
}

export function HomePreview({ edition, posts, children }: {
  edition: Edition; posts: CmsLens[]; children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const front = posts.filter(p => p.paper_section === '전체')
    .sort((a, b) => (a.display_order ?? Infinity) - (b.display_order ?? Infinity));
  const stories = (front.length ? front : posts).slice(0, 3);
  return (
    <section className={s.preview} aria-label="첫 화면">
      {edition === 'A' && <Reading stories={stories} />}
      {edition === 'B' && <Ask stories={stories} />}
      {edition === 'C' && <Index stories={stories} />}
      <div className={s.tools}>
        <button aria-expanded={expanded} aria-controls="reading-options" onClick={() => setExpanded(!expanded)}>
          <MessageCircle size={16}/>{edition === 'B' ? '뉴스 습관 투표' : 'AI 질문 · 뉴스 습관'}<ChevronRight size={14}/>
        </button>
      </div>
      <div id="reading-options" hidden={!expanded}>{expanded && children}</div>
    </section>
  );
}

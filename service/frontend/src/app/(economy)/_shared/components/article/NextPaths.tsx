import Image from 'next/image';
import { RelayPreview, type Prepare } from './RelayPreview';
import Link from 'next/link';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import { trackEvent } from '@/shared/lib/tracking/trackEvent';
import type { ReadingItem } from './readingQueue';
import type { nextPaths } from './storyDesign';

type Open = (event: MouseEvent<HTMLAnchorElement>, item: ReadingItem) => void;

function Artwork({card}: {card: ReadingItem}) {
  const [failed,setFailed] = useState(false);
  return (
    <span className="rq-art" aria-hidden>
      {card.photo && !failed
        ? <Image src={card.photo} alt="" fill sizes="108px" onError={() => setFailed(true)} />
        : <span className="rq-type">LENS</span>}
    </span>
  );
}

function ScanTitle({title}: {title: string}) {
  const parts = title.split(/(\d[\d,]*(?:\.\d+)?(?:%p?|배|조|억|만|건|년|명|GW|원|달러)(?:\s?원)?)/g);
  return <strong>{parts.map((part, i) => i % 2 ? <em key={i}>{part}</em> : part)}</strong>;
}

// 분야별로만 연결한다. 주제의 유사도나 인과관계를 추정하지 않는다.
function LetterMap({items, open}: {items: ReadingItem[]; open: Open}) {
  const groups = new Map<string, ReadingItem[]>();
  for (const card of items) {
    const group = groups.get(card.category) ?? [];
    group.push(card);
    groups.set(card.category, group);
  }
  return <div className="rq-map">
    {Array.from(groups, ([category, cards]) => (
      <section className="rq-cluster" key={category} aria-label={category}>
        <h3>{category}</h3>
        <div className="rq-branches">
          {cards.map(card => (
            <Link key={card.id} className="rq-node" href={card.href} prefetch={false} onClick={event=>open(event,card)}>
              <Artwork card={card}/>
              <span className="rq-node-text">
                <span className="rq-time">{card.date}</span>
                <ScanTitle title={card.title}/>
              </span>
            </Link>
          ))}
        </div>
      </section>
    ))}
  </div>;
}

function Latest({items,open,map}:{items:ReadingItem[];open: Open;map:boolean}) {
  const [filter,setFilter] = useState('');
  const choices = [...new Set(items.map(card => card.category))];
  const list = filter ? items.filter(card=>card.category===filter) : items.slice(0,12);
  const entries = list.map(card=>(
    <Link className="rq-story" key={card.id} href={card.href} prefetch={false} onClick={event=>open(event,card)}>
      <span><span className="rq-meta"><b>{card.category}</b>{card.date}</span><strong>{card.title}</strong></span>
      <Artwork card={card}/>
    </Link>
  ));
  const limit = map || filter ? 8 : 4;
  return (
    <>
      {map && choices.length > 1 && <div data-own-swipe className="rq-options" role="group" aria-label="레터 분야">
        {['', ...choices].map(label=>(
          <button key={label} type="button" aria-pressed={filter===label} onClick={()=>{
            setFilter(label);
            trackEvent('article_latest_filter',{category:label || 'all'});
          }}>{label || '전체'}</button>
        ))}
      </div>}
      {map ? <LetterMap items={list.slice(0,8)} open={open}/> : <div className="rq-list">{entries.slice(0,limit)}</div>}
      {entries.length>limit && <details className="rq-extra" key={filter + String(map)}>
        <summary><span>레터 {entries.length-limit}편 더 보기</span><span>접기</span><ChevronDown size={17}/></summary>
        <div className="rq-list">{entries.slice(limit)}</div>
      </details>}
      <Link href="/lens" className="rq-all">전체 레터 보기 <ArrowRight size={16} aria-hidden/></Link>
    </>
  );
}

const views = ['추천','최신','분야별'] as const;

export function NextPaths({paths,latest,open,articleId,prepare,expanded,root=false}: {
  paths: ReturnType<typeof nextPaths>;
  latest: ReadingItem[];
  open: Open;
  articleId: string;
  prepare: Prepare;
  expanded: string;
  root?: boolean;
}) {
  const [view,setView] = useState<typeof views[number]>(paths.length ? '추천' : '최신');
  const [reopen,setReopen] = useState(false);
  if (!paths.length && !latest.length) return null;
  const select: Open = (event,card) => {
    open(event,card);
    trackEvent('article_recommendation_click', {
      article_id:articleId, to_article_id:card.id, category:card.category,
      section:view === '추천' ? 'paths' : 'latest',
    });
  };
  return <section id={root ? 'letter-map' : undefined} className="lens-paths" aria-label="이어서 읽기">
    {view === '추천' && paths[0]?.card.id === expanded && !reopen ?
      <button type="button" className="preview-return" onClick={()=>setReopen(true)}>다른 추천 보기</button> : <>
    <div className="rq-heading">
      <h2>이어서 읽기</h2>
      {latest.length > 0 && <div className="rq-views" role="group" aria-label="읽을 글 고르기">
        {views.map(label => label === '추천' && !paths.length ? null : (
          <button type="button" key={label} aria-pressed={label === view} onClick={()=>setView(label)}>{label}</button>
        ))}
      </div>}
    </div>
    {view === '추천' ? (
      <div className="path-fan">
        <RelayPreview key={paths[0].card.id} card={paths[0].card} prepare={prepare} open={select}/>
        {paths.slice(1).map(({card}) => (
          <a key={card.id} className="preview-other" href={card.href} onClick={event=>select(event,card)}>
            <Artwork card={card}/>
            <span><small>{card.label} · {card.date.slice(0,5)}</small>{card.title}</span>
          </a>
        ))}
      </div>
    ) : <Latest key={view} items={latest} map={view === '분야별'} open={select}/>}
    </>}
  </section>;
}

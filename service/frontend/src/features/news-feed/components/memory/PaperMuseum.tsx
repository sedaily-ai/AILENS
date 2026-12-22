'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Expand, X, ZoomIn, ZoomOut } from 'lucide-react';
import { editionUrl } from './lib/editionUrl';
import { newspaperImageUrl } from '../birthday/lib/newspaperUrls';
import { frontArticleHref } from '../birthday/lib/birthdayFrontPage';
import { exhibits, type Exhibit } from './data/exhibits';
import s from './paperMuseum.module.css';

function PaperScan({ entry, original = false }: { entry: Exhibit; original?: boolean }) {
  const [source, setSource] = useState(original ? 'full' : 'preview');
  const [x, y, w, h] = entry.box;
  if (source === 'missing') return <span role="status">지면을 불러오지 못했어요</span>;
  // WebKit에서 위로 잘라 낸 지면이 로드 전 높이 0이 되면 지연 로딩이 시작되지 않는다.
  // 초기 비율만 예약하고 로드 후에는 각 원본의 비율을 따른다.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={source === 'full' ? newspaperImageUrl(entry.date) : editionUrl(entry.date)}
    alt={original ? entry.date + ' 서울경제 1면' : ''} loading={original ? 'eager' : 'lazy'}
    style={original ? undefined : { aspectRatio: 'auto 1 / 1.4', width: 100 / w + '%', left: -100 * x / w + '%', top: -100 * y / h + '%' }}
    onError={() => setSource(source === 'preview' ? 'full' : original && source === 'full' ? 'local' : 'missing')} />;
}

function ExhibitViewer({ entry, close }: { entry: Exhibit; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const marker = useRef<HTMLElement>(null);
  const [zoom, setZoom] = useState(false);
  const [marked, setMarked] = useState(true);
  const [x, y, w, h] = entry.box;
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    const el = marker.current!;
    const center = () => el.scrollIntoView({ block: 'center', inline: 'center' });
    const observer = new ResizeObserver(center);
    observer.observe(el.parentElement!);
    return () => observer.disconnect();
  }, []);
  return <dialog ref={dialog} className={s.viewer} aria-label={entry.name} onCancel={close}>
    <header>
      <strong>{entry.date.replaceAll('-', '.')}　서울경제 1면</strong>
      <button onClick={() => setMarked(!marked)} aria-pressed={marked}>위치 표시</button>
      <button aria-label={zoom ? '한 면 보기' : '발췌 부분 확대'} onClick={() => setZoom(!zoom)}>{zoom ? <ZoomOut /> : <ZoomIn />}</button>
      <button aria-label="전시 지면 닫기" onClick={close}><X /></button>
    </header>
    <div className={s.scroll} tabIndex={0}>
      <div className={s.page} style={{ width: zoom ? 'min(3200px, max(1400px, ' + 84 / w + 'vw))' : undefined }}>
        <PaperScan entry={entry} original />
        <i ref={marker} aria-hidden="true" data-mark={marked} style={{ left: x * 100 + '%', marginTop: y * 100 + '%', width: w * 100 + '%', aspectRatio: w / h }} />
      </div>
    </div>
  </dialog>;
}

export function PaperMuseum({ topic }: { topic: string }) {
  const [selected, setSelected] = useState<Exhibit | null>(null);
  const items = exhibits.filter(entry => entry.key === topic);
  if (!items.length) return null;
  return <section id="museum" aria-label="기사 속 신문" className={s.museum}>
    <div className={s.mast}><h2>기사 속 신문</h2><span>서울경제 1면 · {items.length}건</span></div>
    <div className={s.grid}>
      {items.map(entry => {
        const [, , w, h] = entry.box;
        const related = exhibits.filter(other => other.date === entry.date && other.key !== topic);
        const href = entry.id ? frontArticleHref({ news_id: entry.id, original_link: '' }) : null;
        return <article key={entry.name}>
          <button className={s.frame} aria-label={entry.name + ' 원본 보기'} onClick={() => setSelected(entry)}>
            <span className={s.cut} style={{ aspectRatio: w / h, width: 'min(94%, ' + 88 * w / h + 'cqh)' }}>
              <PaperScan entry={entry} />
            </span>
            <span className={s.expand}><Expand size={14} /> 1면 펼치기</span>
          </button>
          <div className={s.caption}>
            <small><time dateTime={entry.date}>{entry.date.replaceAll('-', '.')}</time>　{entry.kind}</small>
            <h3>{entry.name}</h3>
            <p>{entry.story}</p>
            {href && <a href={href} target="_blank" rel="noopener noreferrer">기사 원문 · {entry.headline} <ArrowUpRight size={14}/></a>}
            {related.map(other => <Link key={other.name} prefetch={false} href={'/timemachine/topic/' + other.key + '#museum'}>같은 지면 · {other.name} →</Link>)}
          </div>
        </article>;
      })}
    </div>
    {selected && <ExhibitViewer entry={selected} close={() => setSelected(null)} />}
  </section>;
}

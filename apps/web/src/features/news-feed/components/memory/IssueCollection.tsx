'use client';

import Link from 'next/link';
import { navigateSection } from './lib/navigateSection';
import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { issueFeatures } from './data/issueFeatures';
import { AwayTicket, GumFreight } from './FeatureGraphics';
import { FebruaryEdition } from './FebruaryEdition';
import { issueHash, type Issue } from './data/issueCatalog';
import { SaveEdition } from './SaveEdition';
import { resolveIssue, seriesFollowUp } from './data/issueCollections';
import { editionUrl } from './lib/editionUrl';
import { issueEvent, useIssueReading } from './lib/useIssueReading';
import s from './issueCollection.module.css';

const displayDate = (date: string) => date.replaceAll('-', '.');
const tone = (issue: Issue) => ({ '--tone': issue.color } as CSSProperties);

function subscribe(update: () => void) {
  window.addEventListener('hashchange', update);
  return () => window.removeEventListener('hashchange', update);
}

function Clip({ date, box: [x, y, width, height] }: { date: string; box: Issue['cut'] }) {
  return <span className={s.crop} style={{ aspectRatio: width / height }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img alt="" src={editionUrl(date)} width={1600} height={2235}
      style={{ width: 100 / width + '%', left: -100 * x / width + '%', top: -100 * y / height + '%' }} />
  </span>;
}

function IssueDialog({ date, close }: { date: string; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [large, enlarge] = useState(false);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return <dialog ref={dialog} className={s.dialog} aria-label="서울경제 1면" onClose={close}>
    <div className={s.bar}>
      <span>{displayDate(date)} 1면</span>
      <button onClick={() => enlarge(!large)}>{large ? '축소 －' : '확대 ＋'}</button>
      <button onClick={() => dialog.current?.close()}>닫기 ✕</button>
    </div>
    <div className={s.scroll}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={large ? s.big : undefined} src={editionUrl(date)} alt={displayDate(date) + ' 서울경제 1면'} />
    </div>
  </dialog>;
}

type Feature = typeof issueFeatures[number];

function FeatureBody({ entry, open }: { entry: Feature; open: (date: string) => void }) {
  const baseball = entry.topic === 'team-doosan';
  const ramen = entry.topic === 'cur-ramen';
  let chapter = 0;
  const sourceDate = baseball ? entry.refs[0][0] : entry.date;
  const crop: Issue['cut'] = ramen ? [.162, 1.034, .12, .23]
    : baseball ? [.18, .319, .17, .18] : [.675, .186, .288, .12];
  return <>
    <h1>{entry.title}</h1>
    {entry.body.map((line, i) => {
      if (!line.startsWith('## ')) {
        return <Fragment key={line}>
          <p data-last={i === entry.body.length - 1 ? '' : undefined}>{line}</p>
          {i === (baseball ? 3 : 2) && <figure className={s.original} data-price={ramen || undefined}>
            <button onClick={() => open(sourceDate)} aria-label="원본 1면 펼치기">
              <Clip date={sourceDate} box={crop} />
            </button>
            <figcaption>서울경제　{displayDate(sourceDate)}　1면
              <button className={s.under} onClick={() => open(sourceDate)}>지면 확대 ＋</button>
            </figcaption>
          </figure>}
        </Fragment>;
      }
      const heading = line.slice(3);
      const art = entry.chapterArt[chapter++];
      return <div key={line} className={s.chapter}>
        {art === 'basket' && <FebruaryEdition topic={entry.topic} />}
        {art === 'ticket' && <AwayTicket />}
        {art === 'freight' && <GumFreight />}
        <h2>{heading}</h2>
        {art === 'photo' && <button aria-label="삼성 우승 사진이 실린 1면 펼치기" onClick={() => open(entry.date)}>
          <Clip date={entry.date} box={[.18, .43, .46, .303]} />
        </button>}
      </div>;
    })}
    <details className={s.references}>
      <summary>취재 자료와 원본 지면</summary>
      {entry.refs.map(([date, label]) => <button key={date} onClick={() => open(date)}>
        {displayDate(date)}　{label} ＋
      </button>)}
      {entry.links.map(([label, url]) => <a key={url} href={url} target="_blank" rel="noreferrer">{label} ↗</a>)}
    </details>
    <SaveEdition date={entry.date} />
  </>;
}

export function IssueCollection({ children }: { children: ReactNode }) {
  const hash = useSyncExternalStore(subscribe, () => location.hash, () => '');
  const { issue, stories, position } = resolveIssue(hash);
  const story = stories[position];
  const feature = story && issueFeatures.find(item => item.date === issue.date && item.topic === story.topic);
  const next = stories[position + 1];
  const february = issue.date === '2010-02-03';
  const related = story && seriesFollowUp(story);
  const [opened, open] = useState<string | null>(null);
  const root = useRef<HTMLElement>(null);

  useIssueReading(root, issue, position);
  const showIssue = () => {
    open(issue.date);
    issueEvent('tm_issue_open', issue, position);
  };

  useEffect(() => {
    if (hash === '#topics') {
      // 컬렉션 위에 다른 내용이 있으므로 화면 맨 위가 아니라 컬렉션 자리로 간다.
      const topics = document.getElementById('topics');
      topics?.scrollIntoView();
      topics?.focus({ preventScroll: true });
    } else if (hash.startsWith('#issue/')) {
      root.current?.scrollIntoView();
      root.current?.focus({ preventScroll: true });
    }
  }, [hash]);

  if (!story) return children;

  return (
    <section className={s.special} ref={root} tabIndex={-1} style={tone(issue)} aria-label={story.title}>
      <article data-reading="" className={s.read} key={hash}>
        <div className={s.bar}>
          <a onClick={navigateSection} href="#topics">← 전체 주제</a>
          <span className={s.kicker}>{story.name}　{position + 1} / {stories.length}</span>
        </div>
        {feature ? <FeatureBody entry={feature} open={date => {
          open(date);
          issueEvent('tm_issue_open', issue, position);
        }} /> : <>
        <h1>{story.title}</h1>
        <p>{story.intro}</p>
        {february && <FebruaryEdition topic={story.topic} />}
        <figure>
          {february && <details className={s.clipping}>
            <summary>신문에서 {story.topic === 'cur-car' ? '광고' : '가격표'} 보기</summary>
            <Clip date={issue.date} box={story.box} />
          </details>}
          {!february && <button onClick={showIssue} aria-label={story.caption + ' 1면 펼치기'}>
            <Clip date={issue.date} box={story.box} />
          </button>}
          <figcaption>
            <span>{displayDate(issue.date)}　서울경제 1면 · {story.caption}</span>
            <button className={s.under} onClick={showIssue}>1면 확대 ＋</button>
            <SaveEdition date={issue.date} />
          </figcaption>
        </figure>
        {story.paragraphs.map((text, i) =>
          <p key={text} data-last={i === story.paragraphs.length - 1 ? '' : undefined}>{text}</p>)}
        {related && <Link className={s.followUp} href={related.href} prefetch={false}>
          <span className={s.kicker}>{story.name} 시리즈에서 이어 읽기</span>
          <strong>{related.title} →</strong>
        </Link>}
        </>}
        {next && <div className={s.next}>
          <div><span className={s.kicker}>같은 날의 1면 · {next.name}</span>
            <h3>{next.title}</h3>
          </div>
          <a className={s.cta} onClick={event => { issueEvent('tm_next_click', issue, position); navigateSection(event); }}
            href={issueHash(issue, next)}>
            다음 글 →
          </a>
        </div>}
        {!next && <a className={s.followUp} onClick={navigateSection} href="#topics">전체 주제 보기 →</a>}
        {!feature && !related && <Link className={s.under} prefetch={false} href={story.href}>{story.name} 시리즈에서 이 글 보기 ↗</Link>}
      </article>
      {opened && <IssueDialog date={opened} close={() => open(null)} />}
    </section>
  );
}

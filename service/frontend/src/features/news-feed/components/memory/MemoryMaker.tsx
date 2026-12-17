'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { useRouter } from 'next/navigation';
import { kstTodayStr } from '@/shared/lib/date/date';
import { parseDate } from '../birthday/lib/birthdayModel';
import { useBirthdayToday } from '../birthday/lib/useBirthdayToday';
import { MEMORY_PATHS } from './data/memoryRoutes';
import { hintQuestion, loadDayArticles } from './lib/dayArticles';
import { DEFAULT_HEADLINE, HEADLINE_MAX, STORY_MAX, type MemoryPhoto, type Visibility } from './lib/memoryModel';
import { writeDraft } from './lib/memoryStore';
import { convertPhoto, validatePhoto } from './lib/photoConvert';
import styles from './memoryComposer.module.css';

const koDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };

/**
 * 1단계(사진 선택) — 발행기에서 고른 날짜 위에 사진·헤드라인·사연·공개 범위를 얹어 나만의 1면을 만든다(스펙 3.1).
 * 왼쪽은 사진, 오른쪽은 글. [결과 확인]을 누르면 결과 화면으로 넘어간다. 날짜는 발행기에서 이미 정했으므로 여기서는 묻지 않는다.
 */
export function MemoryMaker({ initialDate, onBack }: { /** 발행기에서 이미 뽑은 날짜. 없으면 오늘. */ initialDate?: string; /** 발행기로 돌아가기. */ onBack?: () => void } = {}) {
  const id = useId();
  const router = useRouter();
  const today = useBirthdayToday();
  const date = initialDate ?? kstTodayStr();
  const [headline, setHeadline] = useState('');
  const [story, setStory] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [photo, setPhoto] = useState<MemoryPhoto | null>(null);
  const [photoError, setPhotoError] = useState('');
  const [converting, setConverting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  // 고른 날짜의 서울경제 1면 톱기사 한 건을 힌트로 불러온다. 날짜가 바뀌면 이전 결과는 쓰지 않는다.
  const [hint, setHint] = useState<{ date: string; title: string | null } | null>(null);
  useEffect(() => {
    let cancelled = false;
    void loadDayArticles(date).then(state => { if (!cancelled) setHint({ date, title: state.status === 'ok' ? state.articles[0]?.title ?? null : null }); });
    return () => { cancelled = true; };
  }, [date]);
  const hintTitle = hint?.date === date ? hint.title : null;

  async function takeFile(file: File | undefined) {
    if (!file) return;
    const problem = validatePhoto(file);
    if (problem) { setPhotoError(problem); return; }
    setPhotoError(''); setConverting(true);
    const converted = await convertPhoto(file);
    setConverting(false);
    if (!converted) setPhotoError('사진을 변환하지 못했어요. 사진 없이도 만들 수 있어요.');
    setPhoto(converted);
  }
  const onFile = (event: ChangeEvent<HTMLInputElement>) => { void takeFile(event.target.files?.[0]); event.target.value = ''; };
  function onDrop(event: DragEvent<HTMLLabelElement>) { event.preventDefault(); setDragging(false); void takeFile(event.dataTransfer.files[0]); }

  function submit() {
    if (!parseDate(date, today)) { setSubmitError('1900년 1월 1일부터 오늘까지의 날짜가 필요해요. 위 발행기에서 날짜를 다시 골라 주세요.'); return; }
    writeDraft({ date, headline, story, visibility, photo, createdAt: new Date().toISOString() });
    router.push(MEMORY_PATHS.result);
  }

  return <form className={styles.composer} onSubmit={event => { event.preventDefault(); submit(); }} noValidate>
    <ol className={styles.steps} aria-label="진행 단계">
      {['사진 선택', '결과 확인', '아카이브 저장'].map((label, i) => <li key={label} className={styles.step} data-state={i === 0 ? 'now' : undefined} aria-current={i === 0 ? 'step' : undefined}>
        <span className={styles.num}>{i + 1}</span>{label}
      </li>)}
    </ol>
    <header className={styles.head}>
      <h2 className={styles.title}>사진을 올려 나만의 1면을 만들어요</h2>
      <p className={styles.date}>{koDate(date)}의 서울경제에 얹어요</p>
    </header>

    <div className={styles.grid}>
      <section className={styles.photoCol} aria-labelledby={`${id}-photo`}>
        <h3 id={`${id}-photo`} className={styles.label}>사진 <span>선택</span></h3>
        <label className={styles.upload} data-drag={dragging || undefined} data-filled={photo ? '' : undefined}
          onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
          <input ref={fileInput} type="file" accept="image/jpeg,image/png" className={styles.sr} onChange={onFile} />
          {photo
            ? <>
              {/* 변환된 데이터 URL이라 next/image가 필요 없다. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={styles.big} src={photo.news} alt="신문용 세피아 하프톤 미리보기" />
              <span className={styles.badge}>신문용 미리보기 · 눌러서 바꾸기</span>
            </>
            : <span className={styles.empty}>
              <i aria-hidden="true">+</i>
              <strong>{converting ? '사진을 바꾸는 중이에요…' : '사진 올리기'}</strong>
              <em>눌러서 고르거나 끌어다 놓으세요</em>
            </span>}
        </label>
        {photo && <div className={styles.minis}>
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.dot} src={photo.receipt} alt="영수증용 도트 미리보기" />
            <figcaption>영수증용 · 1-bit 도트</figcaption>
          </figure>
          <button type="button" onClick={() => setPhoto(null)}>사진 빼기</button>
        </div>}
        <p className={styles.note}>JPG, PNG · 최대 10MB · 사진은 이 기기에서만 바뀌고 위치 정보는 지워져요. 없어도 만들 수 있어요.</p>
        <p className={styles.error} role="alert">{photoError}</p>
      </section>

      <div className={styles.textCol}>
        <section className={styles.field}>
          <label className={styles.label} htmlFor={`${id}-headline`}>한 줄 헤드라인 <span>1면의 큰 제목</span></label>
          <input id={`${id}-headline`} className={styles.input} type="text" maxLength={HEADLINE_MAX} value={headline} placeholder={DEFAULT_HEADLINE} onChange={event => setHeadline(event.target.value)} />
          <p className={styles.counter}>{headline.length}/{HEADLINE_MAX} · 비우면 “{DEFAULT_HEADLINE}”</p>
        </section>

        {hintTitle && <aside className={styles.hint} role="status">
          <p>그날 서울경제 1면 톱기사에서</p>
          <strong>{hintQuestion(hintTitle)}</strong>
          <button type="button" onClick={() => setStory(current => (current.trim() ? current : `${hintQuestion(hintTitle)}\n`))}>사연에 이 질문 넣기</button>
        </aside>}

        <section className={styles.field}>
          <label className={styles.label} htmlFor={`${id}-story`}>사연 <span>그날의 기억</span></label>
          <textarea id={`${id}-story`} className={styles.area} maxLength={STORY_MAX} value={story} onChange={event => setStory(event.target.value)} />
          <p className={styles.counter}>{story.length}/{STORY_MAX}</p>
        </section>

        <section className={styles.field} aria-labelledby={`${id}-vis`}>
          <h3 id={`${id}-vis`} className={styles.label}>공개 범위</h3>
          <div className={styles.seg} role="group" aria-label="공개 범위">
            <button type="button" aria-pressed={visibility === 'private'} onClick={() => setVisibility('private')}>나만 보기</button>
            <button type="button" aria-pressed={visibility === 'public'} onClick={() => setVisibility('public')}>익명으로 공개</button>
          </div>
          <p className={styles.counter}>{visibility === 'public' ? '익명으로만 보이고 실명과 계정은 나오지 않아요. (공개 컬렉션은 서버가 생기면 열려요)' : '나만 볼 수 있어요. 이 기기에만 저장돼요.'}</p>
        </section>
      </div>
    </div>

    <div className={styles.bar}>
      {onBack ? <button type="button" className={styles.back} onClick={onBack}>↑ 발행기로</button> : <span />}
      <div className={styles.submitCol}>
        <button type="submit" className={styles.cta} disabled={converting}>결과 확인 →</button>
        <p className={styles.error} role="alert">{submitError}</p>
      </div>
    </div>
  </form>;
}

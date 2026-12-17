'use client';

import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import type { ChangeEvent, ClipboardEvent, DragEvent } from 'react';
import { useRouter } from 'next/navigation';
import { kstTodayStr } from '@/shared/lib/date/date';
import { parseDate } from '../birthday/lib/birthdayModel';
import { dateFromDigits } from '../birthday/lib/birthdayDial';
import { useBirthdayToday } from '../birthday/lib/useBirthdayToday';
import { MEMORY_PATHS } from './data/memoryRoutes';
import { hintQuestion, loadDayArticles } from './lib/dayArticles';
import { SEED_COLLECTIONS } from './data/seedCollections';
import { DEFAULT_HEADLINE, HEADLINE_MAX, STORY_MAX, type MemoryPhoto, type Visibility } from './lib/memoryModel';
import { useSavedDate, writeDraft, type SavedDateKind } from './lib/memoryStore';
import { convertPhoto, validatePhoto } from './lib/photoConvert';
import styles from './memory.module.css';

type Parts = [string, string, string];
const EVENT_CHIPS = ['2009-11-28', '2002-05-31', '2018-02-09'].map(date => SEED_COLLECTIONS.find(seed => seed.date === date)).filter((seed): seed is NonNullable<typeof seed> => Boolean(seed));
// '링크 복사'가 만든 주소(/timemachine#date=YYYY-MM-DD)로 들어오면 그 날짜로 시작한다. 서버 렌더에서는 비어 있다.
const readHashDate = () => { const match = /(?:^|[#&])date=(\d{4}-\d{2}-\d{2})/.exec(window.location.hash); return match ? match[1] : ''; };
const subscribeHash = (callback: () => void) => { window.addEventListener('hashchange', callback); return () => window.removeEventListener('hashchange', callback); };
const toIso = (parts: Parts) => (parts[0].length === 4 && parts[1] && parts[2] ? `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}` : '');

/** 입력 화면 — 날짜, 사진(두 가지로 자동 변환), 한 줄 헤드라인, 사연, 공개 범위. 만들기를 누르면 결과 화면으로 넘어간다(스펙 3.1). */
export function MemoryMaker() {
  const id = useId();
  const router = useRouter();
  const today = useBirthdayToday();
  const fileInput = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState<Parts | null>(null);
  const hashDate = useSyncExternalStore(subscribeHash, readHashDate, () => '');
  // 직접 고르기 전에는 링크의 날짜, 없으면 오늘.
  const parts: Parts = typed ?? ((hashDate && parseDate(hashDate) ? hashDate : kstTodayStr()).split('-') as Parts);
  const setParts = (next: Parts) => setTyped(next);
  const [headline, setHeadline] = useState('');
  const [story, setStory] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [photo, setPhoto] = useState<MemoryPhoto | null>(null);
  const [photoError, setPhotoError] = useState('');
  const [converting, setConverting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const iso = toIso(parts);
  const valid = Boolean(iso && parseDate(iso, today));

  // 고른 날짜의 서울경제 1면 톱기사 한 건을 힌트로 불러온다. 날짜가 바뀌면 이전 결과는 쓰지 않는다.
  const [hint, setHint] = useState<{ date: string; title: string | null } | null>(null);
  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    void loadDayArticles(iso).then(state => { if (!cancelled) setHint({ date: iso, title: state.status === 'ok' ? state.articles[0]?.title ?? null : null }); });
    return () => { cancelled = true; };
  }, [valid, iso]);
  const hintTitle = valid && hint?.date === iso ? hint.title : null;
  const hintLoading = valid && hint?.date !== iso;
  const incomplete = !parts[0] && !parts[1] && !parts[2];
  const showInvalid = Boolean(iso) && !valid;

  function setDate(next: string) { setParts(next.split('-') as Parts); setSubmitError(''); }
  function update(index: number, value: string) {
    const length = index === 0 ? 4 : 2;
    const digits = value.replace(/\D/g, '').slice(0, length);
    const next = parts.map((part, position) => (position === index ? digits : part)) as Parts;
    setParts(next); setSubmitError('');
    if (digits.length === length && index < 2) document.getElementById(`${id}-date-${index + 1}`)?.focus();
  }
  function paste(event: ClipboardEvent<HTMLInputElement>) {
    const digits = event.clipboardData.getData('text').replace(/\D/g, '');
    if (digits.length !== 8) return;
    event.preventDefault();
    setDate(dateFromDigits(digits));
  }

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
    if (!valid) { setSubmitError(incomplete || !iso ? '날짜를 모두 넣어 주세요.' : `1900년 1월 1일부터 오늘까지의 날짜를 넣어 주세요.`); return; }
    writeDraft({ date: iso, headline, story, visibility, photo, createdAt: new Date().toISOString() });
    router.push(MEMORY_PATHS.result);
  }

  return <div className={styles.maker}>
    <form className={styles.makerForm} onSubmit={event => { event.preventDefault(); submit(); }} noValidate>
      <section className={styles.field} aria-labelledby={`${id}-date`}>
        <h2 id={`${id}-date`} className={styles.fieldTitle}>날짜 선택</h2>
        <p className={styles.fieldHint}>기록하고 싶은 날짜를 골라 주세요. 오늘까지 고를 수 있어요.</p>
        <div className={styles.dateBox} data-invalid={showInvalid || undefined} role="group" aria-label="날짜">
          {([['연', 4, 'YYYY'], ['월', 2, 'MM'], ['일', 2, 'DD']] as const).map(([label, length, placeholder], index) => (
            <div key={label} className={styles.dateCell}>
              <label htmlFor={`${id}-date-${index}`}>{label}</label>
              <input id={`${id}-date-${index}`} type="text" inputMode="numeric" autoComplete="off" maxLength={length} placeholder={placeholder} value={parts[index]}
                aria-invalid={showInvalid || undefined} aria-describedby={`${id}-date-error`}
                onFocus={event => event.currentTarget.select()} onChange={event => update(index, event.target.value)} onPaste={paste}
                onBlur={() => { if (index > 0 && parts[index].length === 1) update(index, parts[index].padStart(2, '0')); }} />
            </div>
          ))}
        </div>
        <p id={`${id}-date-error`} role="alert" className={styles.dateError}>{showInvalid ? '1900년 1월 1일부터 오늘까지의 실제 날짜를 넣어 주세요.' : ''}</p>
        <div className={styles.chips}>
          <button type="button" className={styles.chip} onClick={() => setDate(today)}>오늘</button>
          <SavedDateChip kind="birthday" label="내 생일" today={today} onPick={setDate} />
          <SavedDateChip kind="anniversary" label="기념일" today={today} onPick={setDate} />
        </div>
        <div className={`${styles.chips} ${styles.eventChips}`} aria-label="사건일 예시">
          {EVENT_CHIPS.map(seed => <button key={seed.id} type="button" className={styles.chip} onClick={() => setDate(seed.date)}>{seed.headline} <span className={styles.chipNote}>{seed.date}</span></button>)}
        </div>
      </section>

      <hr className={styles.divider} />

      <section className={styles.field} aria-labelledby={`${id}-photo`}>
        <h2 id={`${id}-photo`} className={styles.fieldTitle}>사진 업로드</h2>
        <p className={styles.fieldHint}>1면과 영수증에 들어갈 사진이에요. 없어도 만들 수 있어요.</p>
        <label className={styles.upload} data-drag={dragging || undefined}
          onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
          <input ref={fileInput} type="file" accept="image/jpeg,image/png" className={styles.visuallyHidden} onChange={onFile} />
          {photo ? <div className={styles.previews}>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.news} alt="신문용 세피아 하프톤 미리보기" />
              <figcaption>신문용 · 세피아 하프톤</figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={styles.dither} src={photo.receipt} alt="영수증용 도트 미리보기" />
              <figcaption>영수증용 · 1-bit 도트</figcaption>
            </figure>
          </div>
            : <div className={styles.uploadEmpty}>
              <span className={styles.plus} aria-hidden="true">+</span>
              <strong>{converting ? '사진을 바꾸는 중이에요…' : '사진 선택'}</strong>
              <span>눌러서 고르거나 끌어다 놓으세요</span>
            </div>}
        </label>
        <p className={styles.uploadNote}>JPG, PNG 파일 지원 (최대 10MB) · 사진은 이 기기에서만 바뀌고 위치 정보는 지워져요</p>
        <p className={styles.uploadError} role="alert">{photoError}</p>
        {photo && <button type="button" className={styles.removePhoto} onClick={() => setPhoto(null)}>사진 빼기</button>}
      </section>

      <hr className={styles.divider} />

      <section className={styles.field}>
        <label className={styles.fieldTitle} htmlFor={`${id}-headline`}>한 줄 헤드라인</label>
        <p className={styles.fieldHint}>1면의 큰 제목이 돼요. 비우면 “{DEFAULT_HEADLINE}”로 나와요.</p>
        {(hintLoading || hintTitle) && <div className={styles.hint} role="status">
          <p className={styles.hintLabel}>그날 서울경제 1면 톱기사에서</p>
          {hintTitle
            ? <>
              <p className={styles.hintQuestion}>{hintQuestion(hintTitle)}</p>
              <div className={styles.hintActions}>
                <button type="button" onClick={() => setStory(current => (current.trim() ? current : `${hintQuestion(hintTitle)}\n`))}>사연에 이 질문 넣기</button>
              </div>
            </>
            : <p className={styles.hintQuestion}>그날의 1면을 찾고 있어요.</p>}
        </div>}
        <input id={`${id}-headline`} className={styles.textInput} type="text" maxLength={HEADLINE_MAX} value={headline} placeholder={DEFAULT_HEADLINE} onChange={event => setHeadline(event.target.value)} />
        <p className={styles.counter}>{headline.length}/{HEADLINE_MAX}</p>
      </section>

      <section className={styles.field}>
        <label className={styles.fieldTitle} htmlFor={`${id}-story`}>사연</label>
        <p className={styles.fieldHint}>그날의 기억을 적어 주세요. 공개하면 컬렉션의 “기억 한 줄 메모”로 보여요.</p>
        <textarea id={`${id}-story`} className={styles.textArea} maxLength={STORY_MAX} value={story} onChange={event => setStory(event.target.value)} />
        <p className={styles.counter}>{story.length}/{STORY_MAX}</p>
      </section>

      <section className={styles.field} aria-labelledby={`${id}-visibility`}>
        <h2 id={`${id}-visibility`} className={styles.fieldTitle}>공개 범위</h2>
        <div className={styles.toggle} role="group" aria-label="공개 범위">
          <button type="button" aria-pressed={visibility === 'private'} onClick={() => setVisibility('private')}>나만 보기</button>
          <button type="button" aria-pressed={visibility === 'public'} onClick={() => setVisibility('public')}>사람들의 컬렉션에 익명 공개</button>
        </div>
        <p className={styles.toggleNote}>{visibility === 'public' ? '익명으로만 보이고, 실명과 계정은 나오지 않아요. (공개 컬렉션은 서버가 생기면 열려요)' : '나만 볼 수 있어요. 이 기기에만 저장돼요.'}</p>
      </section>

      <button type="submit" className={styles.cta} disabled={converting}>신문·영수증 만들기</button>
      <p className={styles.dateError} role="alert">{submitError}</p>
    </form>

    <aside className={styles.makerSide} aria-label="안내">
      <p className={styles.tagline}>당신의 날짜, 그때의 이야기</p>
      <h2 className={styles.sideTitle}>신문과 영수증으로<br />기록을 남겨보세요.</h2>
      <ol className={styles.steps}>
        <li><b>1</b><span>날짜를 고르면 그날 서울경제 1면의 톱기사 3건이 들어와요.</span></li>
        <li><b>2</b><span>사진과 한 줄 헤드라인을 넣으면 나만의 특별판 1면이 돼요.</span></li>
        <li><b>3</b><span>영수증에는 그날의 최저시급과 환율, 당시 물가가 찍혀요.</span></li>
      </ol>
      <p className={styles.tagline}>선택한 날짜의 신문과 영수증을 한 장의 기록으로 만듭니다.</p>
    </aside>
  </div>;
}

/** 내 생일·기념일 칩 — 한 번 알려 주면 이 기기에 기억하고 다음부터는 한 번에 채운다. */
function SavedDateChip({ kind, label, today, onPick }: { kind: SavedDateKind; label: string; today: string; onPick: (date: string) => void }) {
  const id = useId();
  const [saved, setSaved] = useSavedDate(kind);
  const [asking, setAsking] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');

  function commit() {
    const digits = draft.replace(/\D/g, '');
    const date = digits.length === 8 ? dateFromDigits(digits) : '';
    if (!date || !parseDate(date, today)) { setError('YYYYMMDD 8자리 실제 날짜로 넣어 주세요.'); return; }
    setSaved(date); setAsking(false); setDraft(''); setError('');
    onPick(date);
  }
  return <>
    <button type="button" className={styles.chip} onClick={() => (saved ? onPick(saved) : setAsking(true))}>{label}{saved && <span className={styles.chipNote}> {saved.replaceAll('-', '.')}</span>}</button>
    {saved && !asking && <button type="button" className={styles.removeLink} onClick={() => { setDraft(''); setAsking(true); }}>{label} 바꾸기</button>}
    {asking && <div className={styles.inlineAsk} role="group" aria-label={`${label} 입력`}>
      <label htmlFor={`${id}-input`}>{label}을 알려 주세요</label>
      <input id={`${id}-input`} type="text" inputMode="numeric" maxLength={10} placeholder="YYYYMMDD" value={draft} autoFocus onChange={event => { setDraft(event.target.value); setError(''); }}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); commit(); } }} />
      <button type="button" onClick={commit}>저장하고 채우기</button>
      <button type="button" className={styles.quiet} onClick={() => { setAsking(false); setError(''); }}>취소</button>
      <span role="alert" className={styles.dateError}>{error}</span>
      <span className={styles.chipNote}>이 기기에만 저장돼요.</span>
    </div>}
  </>;
}

'use client';
import { useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { newspaperThumbUrl } from '../birthday/lib/birthdayNewspaper';
import { Companions } from './Companions';
import { NOTE_LINE_MAX, NOTE_PEOPLE_MAX, type VaultNote } from './lib/vaultNotes';
import styles from './vaultNoteEditor.module.css';

const SUGGEST = ['엄마', '아빠', '가족', '친구', '연인'];
const QUESTIONS = ['그날 나는 어디에 있었나요?', '누구와 이 신문을 같이 봤나요?', '이날 가장 기억나는 장면은요?'];

/** 사진을 긴 변 560px 로 줄여 data URL 로 만든다(저장 용량을 아끼기 위해). */
function shrink(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 560 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  });
}

/** 지면에 '내 기억'을 남기는 창 — 한 줄, 함께한 사람, 사진(선택). */
export function VaultNoteEditor({ date, note, onSave, onClose }: { date: string; note?: VaultNote; onSave: (note: VaultNote | null) => void; onClose: () => void }) {
  const [line, setLine] = useState(note?.line ?? '');
  const [people, setPeople] = useState<string[]>(note?.people ?? []);
  const [draft, setDraft] = useState('');
  const [photo, setPhoto] = useState<string | undefined>(note?.photo);
  const [failed, setFailed] = useState(false);
  const first = useRef<HTMLTextAreaElement>(null);
  const question = QUESTIONS[Number(date.slice(2, 4)) % QUESTIONS.length];

  useEffect(() => {
    first.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey, true); };
  }, [onClose]);

  function add(name: string) {
    const value = name.trim().slice(0, 8);
    if (!value || people.includes(value) || people.length >= NOTE_PEOPLE_MAX) return;
    setPeople([...people, value]);
    setDraft('');
  }

  return <div className={styles.scrim} onClick={onClose}>
    <form className={styles.sheet} role="dialog" aria-modal="true" aria-label="기억 남기기" onClick={event => event.stopPropagation()}
      onSubmit={event => { event.preventDefault(); onSave({ line: line.trim(), people, photo }); onClose(); }}>
      <div className={styles.head}>
        <h2>{date.replaceAll('-', '.')}<small>내 기억 남기기</small></h2>
        <button type="button" className={styles.x} onClick={onClose} aria-label="닫기"><X size={18} /></button>
      </div>
      <div className={styles.body}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.paper} src={newspaperThumbUrl(date)} alt="" draggable={false} onError={event => { event.currentTarget.style.visibility = 'hidden'; }} />
        <div className={styles.fields}>
          <label className={styles.label} htmlFor="note-line">{question}</label>
          <textarea id="note-line" ref={first} value={line} maxLength={NOTE_LINE_MAX} rows={3} placeholder="한 줄이면 충분해요."
            onChange={event => setLine(event.target.value)} />
          <p className={styles.count}>{line.length} / {NOTE_LINE_MAX}</p>

          <p className={styles.label}>함께한 사람</p>
          <div className={styles.people}>
            {people.map(name => <button key={name} type="button" className={styles.chip} onClick={() => setPeople(people.filter(p => p !== name))} aria-label={`${name} 빼기`}>{name} <X size={12} /></button>)}
            <input value={draft} maxLength={8} placeholder={people.length >= NOTE_PEOPLE_MAX ? '최대 6명' : '이름 입력 후 Enter'} disabled={people.length >= NOTE_PEOPLE_MAX}
              onChange={event => setDraft(event.target.value)}
              onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); add(draft); } }} />
          </div>
          <div className={styles.suggest}>{SUGGEST.filter(name => !people.includes(name)).map(name => <button key={name} type="button" onClick={() => add(name)}>+ {name}</button>)}</div>
          {people.length > 0 && <div className={styles.preview}><Companions names={people} size={30} /></div>}

          <p className={styles.label}>그때 그 시절 사진 <small>(선택)</small></p>
          {photo
            ? <div className={styles.photo}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} alt="올린 사진" />
              <button type="button" onClick={() => setPhoto(undefined)}><X size={14} /> 사진 빼기</button></div>
            : <label className={styles.upload}><ImagePlus size={18} /> 사진 올리기
              <input type="file" accept="image/*" hidden onChange={async event => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                try { setPhoto(await shrink(file)); setFailed(false); } catch { setFailed(true); }
              }} />
            </label>}
          {failed && <p role="alert" className={styles.err}>사진을 읽지 못했어요. 다른 사진으로 시도해 주세요.</p>}
          <p className={styles.note}>사진은 이 브라우저에만 저장돼요. 링크로 건넬 때는 포함되지 않아요.</p>
        </div>
      </div>
      <div className={styles.foot}>
        {note && <button type="button" className={styles.ghost} onClick={() => { onSave(null); onClose(); }}>기억 지우기</button>}
        <span />
        <button type="button" className={styles.ghost} onClick={onClose}>취소</button>
        <button type="submit" className={styles.primary}>저장</button>
      </div>
    </form>
  </div>;
}

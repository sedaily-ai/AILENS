'use client';
import { useEffect, useState } from 'react';
import { Link2, X } from 'lucide-react';
import { newspaperThumbUrl } from '../birthday/lib/birthdayNewspaper';
import { Companions } from './Companions';
import styles from './vaultShare.module.css';

/** 앨범을 누군가에게 건네는 창(목업) — 받는 사람과 한 줄을 정하면 받는 사람 화면 미리보기가 보인다. 실제 링크는 아직 만들지 않는다. */
export function VaultShareSheet({ dates, onClose }: { dates: readonly string[]; onClose: () => void }) {
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');
  const [done, setDone] = useState(false);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey, true); };
  }, [onClose]);
  const shown = dates.slice(0, 4);
  return <div className={styles.scrim} onClick={onClose}>
    <div className={styles.sheet} role="dialog" aria-modal="true" aria-label="앨범 건네기" onClick={event => event.stopPropagation()}>
      <div className={styles.head}>
        <h2>앨범 건네기<small>목업 · 실제 링크는 아직 만들지 않아요</small></h2>
        <button type="button" className={styles.x} onClick={onClose} aria-label="닫기"><X size={18} /></button>
      </div>
      <div className={styles.cols}>
        <div className={styles.form}>
          <label htmlFor="share-to">누구에게 건넬까요?</label>
          <input id="share-to" value={to} maxLength={8} placeholder="예: 아버지" onChange={event => setTo(event.target.value)} />
          <label htmlFor="share-msg">한 줄 메시지</label>
          <textarea id="share-msg" value={message} maxLength={80} rows={3} placeholder="그날 우리 같이 봤던 신문이에요." onChange={event => setMessage(event.target.value)} />
          <p className={styles.hint}>지면 {dates.length}장과 한 줄이 담겨요. 사진은 포함되지 않아요.</p>
        </div>
        <div className={styles.preview} aria-label="받는 사람 화면 미리보기">
          <p className={styles.tag}>받는 사람 화면 미리보기</p>
          <div className={styles.card}>
            <p className={styles.from}>{to ? `${to}님께` : '받는 분께'}</p>
            <div className={styles.fan}>
              {shown.map((date, i) => <span key={date} style={{ ['--i' as string]: i - (shown.length - 1) / 2 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={newspaperThumbUrl(date)} alt="" draggable={false} onError={event => { event.currentTarget.style.visibility = 'hidden'; }} /></span>)}
            </div>
            <p className={styles.msg}>{message || '여기에 보낸 한 줄이 보여요.'}</p>
            <Companions names={['나']} size={26} label={false} />
            <small>지면 {dates.length}장을 건네받았어요</small>
          </div>
        </div>
      </div>
      <div className={styles.foot}>
        {done && <p role="status">목업이라 실제 링크는 만들지 않았어요.</p>}
        <span />
        <button type="button" className={styles.primary} onClick={() => setDone(true)}><Link2 size={16} /> 링크 복사</button>
      </div>
    </div>
  </div>;
}

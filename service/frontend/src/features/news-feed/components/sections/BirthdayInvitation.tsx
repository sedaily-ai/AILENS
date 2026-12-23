'use client';

import { ArrowRight } from 'lucide-react';
import { designs } from '@/entities/editor';
import { BirthdayPortrait } from './BirthdayPortrait';
import { ArchiveSky } from './ArchiveSky';
import { CardArt } from './TimeDeck';
import s from './BirthdayInvitation.module.css';

function Clock() {
  return <svg className={s.clock} viewBox="0 0 300 300" fill="none" stroke="currentColor">
    <circle cx="150" cy="150" r="143" opacity=".4" />
    <circle cx="150" cy="150" r="124" opacity=".7" />
    <circle cx="150" cy="150" r="114" strokeDasharray="1 5" />
    {Array.from({ length: 60 }, (_, i) =>
      <path key={i} transform={`rotate(${i * 6} 150 150)`} d={i % 5 ? 'M150 13v5' : 'M150 9v15'} opacity={i % 5 ? .6 : 1} />)}
    <g fill="currentColor" stroke="none">
      {[0,90,180,270].map(angle => <path key={angle} transform={`rotate(${angle} 150 150)`} d="M150 0l3 9 9 2-9 2-3 10-3-10-9-2 9-2Z"/>)}
    </g>
  </svg>;
}

export function BirthdayDeck() {
  return (
    <span className={s.art} aria-hidden>
      <Clock />
      <span className={s.deck}>
        <span className={s.left}><CardArt index={0} /></span>
        <span className={s.right}><CardArt index={2} /></span>
        <span className={s.paper}>
          <b>서울경제</b>
          <small>✦　생 일 특 별 판　✦</small>
          <svg viewBox="0 0 100 68" fill="#273452">
            <path d="M0 0h100v68H0Z"/>
            <circle cx="50" cy="37" r="22" fill="#ffda8b"/>
            <path fill="#a37a72" d="M0 29 27 44 45 40 60 43 100 20V68H0Z"/>
            <path d="M0 44 17 37 39 48 57 52 81 39 100 43V68H0Z"/>
            <path stroke="#ffe4ad" d="M15 9v10m-5-5h10M79 6v6m-3-3h6M0 59h100m-64 4h23"/>
          </svg>
          <i />
        </span>
      </span>
    </span>
  );
}

export function BirthdayInvitation({ editor, onOpen }: {
  editor?: { id: string; nickname: string; image: string };
  onOpen: () => void;
}) {
  return (
    <div className={s.wrap}>
      <button type="button" className={s.portal} onClick={onOpen} aria-haspopup="dialog">
        {editor && designs[editor.id] ? <BirthdayPortrait id={editor.id} /> : <>
        <span className={s.sky} aria-hidden><ArchiveSky era="blue" /></span>
        <BirthdayDeck />
        </>}
        <span className={s.copy}>
          <span className={s.host}>
            ✦　{editor ? `${editor.nickname} ${designs[editor.id]?.name ?? ''}` : '서울경제'} · 생일 특별판
          </span>
          <strong>내가 태어난 날,<br/>세상은 어땠을까?</strong>
          <span className={s.ticket}>그날의 신문 펼치기 <ArrowRight size={17} aria-hidden /></span>
        </span>
      </button>
    </div>
  );
}

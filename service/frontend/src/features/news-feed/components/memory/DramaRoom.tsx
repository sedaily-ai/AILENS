'use client';

import { PaperMuseum } from './PaperMuseum';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Minus, Newspaper, Plus, Power, Tv } from 'lucide-react';
import type { Curation } from './data/curations';
import { Issue, Reader, Ticket, useSceneSwipe, VenueHeader } from './VenueRoom';
import s from './venueRoom.module.css';
import tv from './dramaRoom.module.css';

const channel = (index: number) => 'CH ' + String(index + 1).padStart(2, '0');

// 연도별 삽화는 실제 작품의 한 장면이 아니다. 화면에 표시할 연도와 날짜는 큐레이션을 따른다.
const programs: Record<string, { scene: string; memory: string }> = {
  '1995': { scene: '눈 오는 밤, 버스 정류장에서 마주 선 두 사람', memory: '첫 소절만 들어도 떠오르는 드라마 주제가가 있나요?' },
  '2003': { scene: '궁궐 회랑에서 뒤돌아보는 한복 차림의 여인', memory: '온 가족이 모여 보던 사극, 누가 명대사를 따라 했나요?' },
  '2021': { scene: '비 내리는 골목을 살피는 남자', memory: '다음 화를 누르다 밤을 새운 드라마가 있나요?' },
};

export function DramaRoom({ item, born }: { item: Curation; born: number | null }) {
  const [index, setIndex] = useState(0);
  const [power, setPower] = useState(true);
  const [paper, setPaper] = useState(false);
  const [reading, setReading] = useState(false);
  const day = item.days[index];
  const year = day.slice(0, 4);
  const program = programs[year];
  const tune = (next: number) => {
    setIndex((next + item.days.length) % item.days.length);
    setPower(true);
  };
  const step = (direction: number) => tune(index + direction);
  const swipe = useSceneSwipe(step);
  const toggleSource = () => { setPaper(!paper); setPower(true); };
  const open = () => setReading(true);
  const display = !power ? 'TV 켜기' : paper ? '서울경제 1면 펼치기' : '그날 신문으로 전환';

  return <main className={s.room} data-venue="drama">
    <VenueHeader />
    <div className={s.wrap} onKeyDown={e => {
      if (reading || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        step(e.key === 'ArrowLeft' ? -1 : 1);
      }
    }}>
      <div className={s.heading}>
        <span>서울경제 안방극장</span>
        <h1>{item.title}</h1>
      </div>
      <div className={s.scene} {...swipe}>
        <div className={tv.living} data-power={power}>
          <button className={tv.tube} data-fx="own" aria-label={display}
            onClick={() => !power ? setPower(true) : paper ? open() : toggleSource()}>
            {power && <span className={tv.signal} key={day + String(paper)}>
              {paper ? <Issue date={day} /> : <>
                <span className={tv.program} data-year={year} role="img" aria-label={program?.scene} />
                <span className={tv.osd}>{channel(index)}</span>
              </>}
            </span>}
          </button>
        </div>
      </div>
      <section className={s.console} aria-label="드라마 채널">
        <div className={tv.remote} role="group" aria-label="TV 리모컨">
          <div className={tv.row}>
            <button className={tv.power} onClick={() => setPower(!power)}
              aria-label="TV 전원" aria-pressed={power}><Power size={20} /></button>
            <div className={tv.panel} role="status">{power ? channel(index) + (paper ? ' · 신문' : ' · 드라마') : 'TV 꺼짐'}</div>
            <button className={tv.source} onClick={toggleSource}>
              {paper ? <><Tv size={15} /> 드라마</> : <><Newspaper size={15} /> 그날 신문</>}
            </button>
          </div>
          <div className={tv.buttons}>
            <button aria-label="이전 채널" onClick={() => step(-1)}><Minus size={21} /></button>
            {item.days.map((date, i) => <button key={date} aria-pressed={power && i === index}
              onClick={() => tune(i)}><small>{channel(i)}</small>{date.slice(0, 4)}</button>)}
            <button aria-label="다음 채널" onClick={() => step(1)}><Plus size={21} /></button>
          </div>
        </div>
        <Ticket key={day} item={item} born={born} index={index} open={open} />
        <p className={tv.memory}>{program?.memory}</p>
        <Link className={s.switch} href="/timemachine/topic/cur-movies#scene">극장으로 가기 <ArrowUpRight size={16} /></Link>
      </section>
      <p className={s.fine}>거실과 드라마 장면은 AI로 그린 창작 삽화입니다.<br />신문은 해당 날짜의 서울경제 1면이며 날짜와 설명은 편집팀이 확인하고 있어요.</p>
    </div>
    <PaperMuseum topic={item.id} />
    {reading && <Reader date={day} close={() => setReading(false)} />}
  </main>;
}

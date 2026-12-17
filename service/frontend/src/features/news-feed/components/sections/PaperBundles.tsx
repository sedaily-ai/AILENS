'use client';

import Link from 'next/link';
import Image from 'next/image';
import { LENS_PERSPECTIVES } from '@/shared/constants/lensPerspectives';
import { STORY_BUNDLES } from '@/shared/constants/storyBundles';

type Colors = { ink: string; inkSoft: string; meta: string; hair: string; rule: string; accent: string; photoBg: string };

/** 지면 "묶음" 보기 — 1건 지면과 같은 판형·격자에, 여러 기사를 한 주제로 묶은 이야기를 배치(시안). */
export function PaperBundles({ day, C }: { day?: string; C: Colors }) {
  const list = STORY_BUNDLES.filter((b) => !day || day.startsWith(b.date));
  if (list.length === 0) {
    return (
      <p style={{ padding: '48px 20px', textAlign: 'center', fontSize: 14, color: C.meta, fontWeight: 600 }}>
        이 날은 묶음 이야기가 없어요. 1건 보기로 지면을 확인해 주세요.
      </p>
    );
  }
  const [lead, ...rest] = list;
  const below = rest.slice(0, 2);
  const side = rest.slice(2);
  const card = (b: typeof lead, thumb: string) => (
    <Link key={b.href} href={b.href} className="pb-item">
      <h3 className="pb-h">{b.title}</h3>
      <div className="pb-photo"><Image src={b.image} alt="" fill sizes={thumb} /></div>
      <span className="pb-tag">{b.tag} <i>{b.compare}</i></span>
      <p className="pb-deck">{b.deck}</p>
      <div className="pb-meta">
        <span className="pb-stack" aria-hidden>{Array.from({ length: Math.min(b.sourceCount, 7) }, (_, i) => <b key={i} style={{ width: 14 - i }} />)}</span>
        기사 {b.sourceCount}건 묶음
      </div>
    </Link>
  );
  return (
    <div className="pb">
      <style>{`
        .pb { display: grid; grid-template-columns: minmax(0, 2.05fr) minmax(0, 1fr); position: relative; background: #fcf9f2; padding: 14px 20px 18px; margin: 0 -6px;
          box-shadow: 0 0 0 1px ${C.hair}, 0 14px 28px -10px rgba(60, 40, 20, .22); }
        .pb::before { content: ''; position: absolute; left: 0; right: 0; top: 50%; border-top: 1px dashed rgba(60, 40, 20, .12); pointer-events: none; }
        .pb-ribbon { grid-column: 1 / -1; display: flex; align-items: center; gap: 10px; margin: 0 0 16px; font-size: 11px; font-weight: 800; letter-spacing: .14em; color: ${C.meta}; }
        .pb-ribbon::after { content: ''; flex: 1; border-top: 3px double ${C.ink}; opacity: .7; }
        .pb-ribbon b { color: #fff; background: ${C.ink}; padding: 3px 8px; letter-spacing: .12em; }
        .pb a { color: inherit; text-decoration: none; }
        .pb-main { padding-right: 24px; border-right: 1px solid ${C.hair}; }
        .pb-side { padding-left: 24px; display: flex; flex-direction: column; }
        .pb-tag { display: inline-flex; flex-wrap: wrap; gap: 8px; align-items: center; font-size: 11.5px; font-weight: 700; letter-spacing: .06em; color: ${C.accent}; }
        .pb-tag i { font-style: normal; color: ${C.meta}; font-weight: 600; letter-spacing: 0; }
        .pb-h { font-family: 'Noto Serif KR', 'Nanum Myeongjo', serif; font-weight: 800; letter-spacing: -0.025em; color: ${C.ink}; margin: 8px 0 0; }
        .pb-main .pb-h { font-size: clamp(30px, 3.6vw, 44px); line-height: 1.2; }
        .pb a:hover .pb-h { text-decoration: underline; text-underline-offset: 5px; text-decoration-thickness: 1px; }
        .pb-lead-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.55fr); gap: 20px; margin-top: 16px; }
        .pb-col { border-top: 1px solid ${C.ink}; padding-top: 10px; }
        .pb-label { display: block; text-align: center; font-size: 12px; font-weight: 800; padding-bottom: 8px; border-bottom: 1px solid ${C.ink}; margin-bottom: 12px; }
        .pb-deck { color: ${C.inkSoft}; margin: 0; line-height: 1.75; font-size: 14px; }
        .pb-srcs { list-style: none; margin: 14px 0 0; padding: 0; counter-reset: s; }
        .pb-srcs li { counter-increment: s; display: grid; grid-template-columns: 18px 1fr; gap: 6px; padding: 7px 0; border-top: 1px dotted ${C.hair}; font-size: 12.5px; line-height: 1.5; color: ${C.ink}; }
        .pb-srcs li::before { content: counter(s); font-weight: 800; color: ${C.accent}; font-variant-numeric: tabular-nums; }
        .pb-srcs small { display: block; color: ${C.meta}; font-size: 11px; }
        .pb-more { margin: 6px 0 0; font-size: 12px; color: ${C.meta}; }
        .pb-cta { display: inline-block; margin-top: 14px; font-size: 14px; font-weight: 800; color: ${C.ink}; border-bottom: 1.5px solid ${C.ink}; padding-bottom: 1px; }
        .pb-photo { position: relative; aspect-ratio: 3 / 2; background: ${C.photoBg}; overflow: hidden; }
        .pb-photo img { object-fit: cover; }
        .pb-cap { margin: 6px 0 0; font-size: 11.5px; color: ${C.meta}; line-height: 1.5; }
        .pb-faces { display: flex; align-items: center; margin-top: 12px; }
        .pb-faces span { width: 28px; height: 28px; border-radius: 50%; overflow: hidden; margin-right: -6px; border: 2px solid #f5f1e8; background: #fff; }
        .pb-faces span img { width: 100%; height: 100%; object-fit: cover; }
        .pb-faces em { font-style: normal; margin-left: 14px; font-size: 12px; color: ${C.meta}; }
        .pb-item { display: block; padding: 16px 0; border-top: 1px solid ${C.hair}; }
        .pb-item:first-child { border-top: 0; padding-top: 0; }
        .pb-item .pb-h { font-size: 19px; line-height: 1.35; text-align: center; margin: 0 0 10px; }
        .pb-item .pb-photo { aspect-ratio: 16 / 9; }
        .pb-item .pb-tag { margin-top: 10px; }
        .pb-item .pb-deck { font-size: 13px; margin-top: 6px; }
        .pb-meta { display: flex; align-items: center; gap: 8px; margin-top: 8px; font-size: 11.5px; color: ${C.meta}; }
        .pb-stack { display: inline-flex; flex-direction: column; gap: 2px; }
        .pb-stack b { display: block; height: 2px; background: ${C.ink}; opacity: .55; }
        .pb-below { display: grid; grid-template-columns: 1fr 1fr; gap: 0; margin-top: 22px; border-top: 1px solid ${C.ink}; padding-top: 18px; }
        .pb-below .pb-item { padding: 0 18px; border-top: 0; }
        .pb-below .pb-item:first-child { padding-left: 0; border-right: 1px solid ${C.hair}; }
        .pb-below .pb-item:last-child { padding-right: 0; }
        .pb-about { margin-top: 18px; padding: 16px; border: 1px solid ${C.ink}; font-size: 13px; line-height: 1.65; color: ${C.inkSoft}; }
        .pb-about p { margin: 0; }
        .pb-about-h { font-family: 'Noto Serif KR', serif; font-size: 17px; font-weight: 800; color: ${C.ink}; margin-bottom: 6px !important; }
        .pb-about ul { list-style: none; margin: 10px 0 0; padding: 0; }
        .pb-about li { padding: 5px 0; border-top: 1px dotted ${C.hair}; }
        .pb-about b { color: ${C.accent}; margin-right: 6px; }
        .pb-note { grid-column: 1 / -1; margin: 18px 0 0; padding-top: 10px; border-top: 1px solid ${C.hair}; font-size: 11.5px; color: ${C.meta}; }
        @media (max-width: 860px) {
          .pb { grid-template-columns: 1fr; padding: 12px 14px 16px; margin: 0 -4px; }
          .pb-main { border-right: 0; padding-right: 0; padding-bottom: 20px; }
          .pb-side { padding-left: 0; border-top: 1px solid ${C.rule}; padding-top: 16px; }
          .pb-lead-grid { grid-template-columns: 1fr; }
          .pb-lead-grid .pb-photo-wrap { order: -1; }
          .pb-below { grid-template-columns: 1fr; }
          .pb-below .pb-item { padding: 16px 0 !important; border-right: 0 !important; }
        }
      `}</style>
      <p className="pb-ribbon"><b>별지</b>묶음판 · 한 주제, 여러 기사</p>

      <div className="pb-main">
      <Link href={lead.href} className="pb-lead">
        <span className="pb-tag">묶음 1면 · {lead.tag} <i>{lead.compare}</i></span>
        <h3 className="pb-h">{lead.title}</h3>
        <div className="pb-lead-grid">
          <div className="pb-col">
            <span className="pb-label">기사 {lead.sourceCount}건 묶음</span>
            <p className="pb-deck">{lead.deck}</p>
            {lead.sources.length > 0 && (
              <>
                <ol className="pb-srcs">
                  {lead.sources.map((x) => <li key={x.title}><span>{x.title}<small>서울경제 {x.date}</small></span></li>)}
                </ol>
                {lead.sourceCount > lead.sources.length && <p className="pb-more">외 {lead.sourceCount - lead.sources.length}건</p>}
              </>
            )}
            <span className="pb-cta">펼쳐 보기 →</span>
            <div className="pb-faces">
              {LENS_PERSPECTIVES.slice(0, 4).map((p) => (
                <span key={p.illustration} style={{ boxShadow: `0 0 0 2px ${p.color}` }}><Image src={p.illustration} alt="" width={28} height={28} /></span>
              ))}
              <em>넷이 함께 봐요</em>
            </div>
          </div>
          <div className="pb-photo-wrap">
            <div className="pb-photo"><Image src={lead.image} alt="" fill sizes="(max-width: 860px) 100vw, 520px" /></div>
            <p className="pb-cap">{lead.caption}</p>
          </div>
        </div>
      </Link>
        <div className="pb-below">{below.map((b) => card(b, '(max-width: 860px) 100vw, 360px'))}</div>
      </div>

      <div className="pb-side">
        {side.map((b) => card(b, '(max-width: 860px) 100vw, 320px'))}
        <div className="pb-about">
          <p className="pb-about-h">묶음 1면은</p>
          <p>하루치 서울경제 기사 가운데 한 주제로 엮이는 기사들을 모아, 그때와 지금을 비교하며 읽는 이야기예요.</p>
          <ul>
            <li><b>비교</b> 1년 전, 2년 전 같은 때 기사와 나란히</li>
            <li><b>체험</b> 내 경우를 직접 골라 보기</li>
            <li><b>토크</b> 민철·하은·준서·소율의 네 가지 시선</li>
          </ul>
        </div>
      </div>
      <p className="pb-note">묶음 이야기는 시안이에요. 사실과 사진은 서울경제 기사에서, 진행과 해석은 AI LENS가 썼어요.</p>
    </div>
  );
}

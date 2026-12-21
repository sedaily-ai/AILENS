'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { EDITORS } from '@ailens/domain';
import { pickLensPhoto } from '@/shared/constants/lensPerspectives';
import type { CmsLens } from '@/shared/lib/api/cmsPostsApi';
import { pickLenses } from '../../lib/paperLenses';

type Colors = { ink: string; inkSoft: string; meta: string; hair: string };

/** 같은 날 지면, 네 가지 시선 — 대표 에디터 4명이 각자 눈여겨본 기사를 한 장씩. 규칙으로 고른 시안이며 생성 비용이 없다. */
export function PaperLenses({ pool, hrefOf, titleOf, C }: { pool: CmsLens[]; hrefOf: (l: CmsLens) => string; titleOf: (headline: string) => string; C: Colors }) {
  const picks = pickLenses(pool);
  if (picks.length < 2) return null;
  return (
    <section className="lv" aria-labelledby="lv-title">
      <style>{css(C)}</style>
      <header className="lv-head">
        <h3 id="lv-title">같은 날, 네 가지 시선</h3>
        <p>에디터마다 눈여겨본 기사가 달라요</p>
      </header>
      <ul className="lv-grid">
        {picks.map((pick, i) => {
          const editor = EDITORS.find((e) => e.id === pick.id);
          if (!editor) return null;
          const photo = pickLensPhoto(pick.article);
          return (
            <li key={pick.id} style={{ ['--i' as string]: i, ['--bg' as string]: editor.tone.bg, ['--fg' as string]: editor.tone.fg }}>
              <Link href={hrefOf(pick.article)} prefetch={false} className="lv-card" aria-label={`${editor.nickname}의 시선: ${pick.article.headline}`}>
                <span className="lv-who">
                  <Image src={editor.image ?? ''} alt="" width={40} height={40} className="lv-avatar" />
                  <span className="lv-name"><strong>{editor.nickname}</strong><small>{editor.name}</small></span>
                  <ArrowUpRight size={16} className="lv-go" aria-hidden />
                </span>
                <span className="lv-title">{titleOf(pick.article.headline)}</span>
                <span className="lv-foot">
                  <span className="lv-reason">{pick.reason}</span>
                  {photo && <Image src={photo} alt="" width={44} height={44} className="lv-thumb" />}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const css = (C: Colors) => `
.lv{margin:0 0 22px}
.lv-head{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 12px;margin:0 0 12px}
.lv-head h3{margin:0;font-size:15px;font-weight:800;letter-spacing:-.02em;color:${C.ink}}
.lv-head p{margin:0;font-size:12.5px;color:${C.meta}}
.lv-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:0;padding:0;list-style:none}
.lv-grid>li{animation:lv-in .55s cubic-bezier(.22,1,.36,1) both;animation-delay:calc(var(--i) * 70ms)}
.lv-card{position:relative;display:flex;flex-direction:column;gap:12px;height:100%;padding:14px 14px 13px;border-radius:16px;color:${C.ink};text-decoration:none;
  background:linear-gradient(165deg,var(--bg) 0,#fffdf8 62%);box-shadow:0 0 0 1px ${C.hair},0 1px 2px #1c1a1708;transition:transform .35s cubic-bezier(.22,1,.36,1),box-shadow .35s}
.lv-card:hover{transform:translateY(-3px);box-shadow:0 0 0 1px var(--fg),0 14px 26px -16px var(--fg)}
.lv-card:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
.lv-who{display:flex;align-items:center;gap:10px}
.lv-avatar{flex:none;width:40px;height:40px;border-radius:50%;object-fit:cover;background:#fff;box-shadow:0 0 0 2px #fff,0 0 0 3.5px var(--fg)}
.lv-name{display:flex;flex-direction:column;min-width:0;line-height:1.3}
.lv-name strong{font-size:14px;font-weight:800;color:var(--fg)}
.lv-name small{font-size:11.5px;color:${C.meta};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lv-go{margin-left:auto;flex:none;color:var(--fg);opacity:.45;transition:transform .3s,opacity .3s}
.lv-card:hover .lv-go{opacity:1;transform:translate(2px,-2px)}
.lv-title{font-size:15.5px;font-weight:700;line-height:1.5;letter-spacing:-.02em;word-break:keep-all;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.lv-foot{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;margin-top:auto}
.lv-reason{display:inline-block;padding:4px 10px;border-radius:999px;background:var(--bg);color:var(--fg);font-size:12px;font-weight:700;line-height:1.4;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--fg) 22%,transparent)}
.lv-thumb{flex:none;width:44px;height:44px;border-radius:10px;object-fit:cover}
@keyframes lv-in{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@media(max-width:900px){.lv-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:600px){.lv-grid{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -16px;padding:4px 16px 14px;scrollbar-width:none}.lv-grid::-webkit-scrollbar{display:none}.lv-grid>li{flex:0 0 78%;scroll-snap-align:start}.lv-card{padding:13px}.lv-title{-webkit-line-clamp:3}}
@media(prefers-reduced-motion:reduce){.lv-grid>li{animation:none}.lv-card{transition:none}}
`;

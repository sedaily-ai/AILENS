'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { EditorAvatar, EDITORS, type useFollowedEditors } from '@/features/letter';

type Follow = ReturnType<typeof useFollowedEditors>;

/** 받침 유무에 따라 조사를 고른다(이/가, 은/는 등). */
export function josa(word: string, withFinal: string, withoutFinal: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0 ? withFinal : withoutFinal;
}

// 나의 에디터 — 에디터가 곧 캐릭터다(docs/architecture/캐릭터-기획-v0.md 3-1). 팔로우 전에는 대표 에디터를 소개해 첫 팔로우를 돕는다.
export function MyEditors({ follow }: { follow: Follow }) {
  const intro = EDITORS.filter(editor => editor.mbti && !follow.ids.includes(editor.id)).slice(0, 3);
  return <section className="me" aria-labelledby="me-title">
    <h2 id="me-title" className="ml2-sub">나의 에디터 <span className="ml-heading-count">{follow.ready ? follow.ids.length : '·'}</span></h2>
    {!follow.ready ? <p className="ml-helper" role="status">불러오는 중</p> : !follow.available ? <p className="ml-helper">에디터 목록을 불러오지 못했어요.</p> : <>
      {follow.followed.length > 0 && <ul className="me-row">
        {follow.followed.map(editor => <li key={editor.id}>
          <Link href={`/letter/editors/${editor.id}`} className="me-chip"><EditorAvatar editor={editor} size={40} /><span><strong>{editor.name}</strong><small>{editor.nickname}</small></span></Link>
        </li>)}
      </ul>}
      {follow.items.filter(item => !item.active).map(item => <p className="ml-helper" key={item.id}>{item.name} · 활동 중지 <button type="button" className="ml-text-link" disabled={follow.pending} onClick={() => void follow.toggle(item.id)}>해제</button></p>)}
      {intro.length > 0 && <>
        <p className="ml-helper me-lead">{follow.followed.length ? '함께 읽을 에디터를 더 만나 보세요.' : '에디터를 팔로우하면 그 에디터의 새 레터를 먼저 보여 드려요.'}</p>
        <ul className="me-intro">{intro.map(editor => <li key={editor.id} className="me-card">
          <Link href={`/letter/editors/${editor.id}`} className="me-card-top"><EditorAvatar editor={editor} size={48} /><span><strong>{editor.name}</strong><small>{editor.nickname}</small></span></Link>
          <p>{editor.summary}</p>
          <button type="button" className="me-follow" disabled={follow.pending} onClick={() => void follow.toggle(editor.id)}>함께 읽기</button>
        </li>)}</ul>
      </>}
      <Link href="/letter" className="ml-text-link me-all">모든 에디터 보기 <ArrowUpRight size={14} /></Link>
    </>}
  </section>;
}

export const MY_EDITORS_CSS = `
.me{padding-top:22px;border-top:1px solid var(--ml-border)}
.me .ml2-sub{margin-bottom:14px}
.me-row,.me-intro{margin:0;padding:0;list-style:none}
.me-row{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:6px}
.me-chip{display:inline-flex;align-items:center;gap:10px;padding:6px 14px 6px 6px;border-radius:999px;background:#fff;box-shadow:0 0 0 1px var(--ml-border);color:var(--ml-ink)}
.me-chip span,.me-card-top span{display:flex;flex-direction:column;line-height:1.35}
.me-chip strong,.me-card strong{font-size:14px;font-weight:700}
.me-chip small,.me-card small{font-size:12px;color:var(--ml-muted)}
.me-lead{margin:10px 0 12px}
.me-intro{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
.me-card{display:flex;flex-direction:column;gap:10px;padding:16px;border:1px solid var(--ml-border);border-radius:10px;background:#fff}
.me-card-top{display:flex;align-items:center;gap:12px;color:var(--ml-ink)}
.ml-page .me-card p{margin:0;font-size:13px;line-height:1.7;color:#4a4742;word-break:keep-all}
.ml-page .me-follow{align-self:flex-start;min-height:34px;padding:0 14px;border:1px solid var(--ml-ink);border-radius:999px;background:none;font-size:13px;font-weight:600;color:var(--ml-ink)}
.ml-page .me-follow:hover:not(:disabled){background:var(--ml-ink);color:#fff}
.me-all{display:inline-flex;margin-top:14px}
.lead-by{display:flex;align-items:center;gap:10px;margin:0 0 12px;font-size:13.5px;color:var(--ml-muted)}
.lead-by strong{color:var(--ml-ink);font-weight:700}
`;

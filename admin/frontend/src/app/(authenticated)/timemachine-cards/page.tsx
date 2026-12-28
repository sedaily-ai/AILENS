"use client";

import { useEffect, useState } from "react";
import { adminApi, type ReviewCard } from "@/lib/adminClient";

type Page = Awaited<ReturnType<typeof adminApi.reviewCards>>;
const fields = [
  ["topic", "주제", 32], ["title", "제목", 100], ["dateISO", "기사 날짜", 10],
  ["id", "빅카인즈 기사 번호 17자리", 17], ["text", "기사 요약", 500], ["alt", "이미지 설명", 200],
] as const;

export default function Review() {
  const [query, setQuery] = useState({ q: "", live: "0", offset: "0" });
  const [page, setPage] = useState<Page>();
  const [selected, select] = useState<ReviewCard>();
  const [busy, setBusy] = useState(false);
  const [notice, inform] = useState("");
  const live = query.live === "1";
  const offset = Number(query.offset);
  const load = (changes: Partial<typeof query>) => {
    setPage(undefined);
    select(undefined);
    setQuery({ ...query, ...changes });
  };
  useEffect(() => {
    let active = true;
    adminApi.reviewCards(new URLSearchParams(query)).then(data => {
      if (active) setPage(data);
    }).catch(e => { if (active) inform(e.message); });
    return () => { active = false; };
  }, [query]);

  async function decide(form: HTMLFormElement) {
    if (!page || !selected || busy || !confirm(live ? "운영 페이지에서 내릴까요?" : "이 카드와 입력한 문구를 공개할까요?")) return;
    const data = new FormData(form);
    setBusy(true);
    try {
      await adminApi.decideCard({ ...Object.fromEntries(data), verified: data.has("verified"),
        token: selected.token, etag: page.etag, action: live ? "withdraw" : "publish" });
      load({ offset: String(page.cards.length === 1 ? Math.max(0, offset-12) : offset) });
      inform(live ? "공개 목록에서 내렸습니다." : "공개 목록에 추가했습니다.");
    } catch (e) { inform(String(e)); }
    finally { setBusy(false); }
  }

  return <section className="space-y-5">
    <h1 className="text-2xl font-bold">타임머신 이미지 검수</h1>
    <p className="text-sm text-gray-600">원본은 비공개로 보관합니다. 검수 후 공개한 사본은 ‘그때 그 시절’에 표시됩니다. 미리보기는 15분 후 새로고침하세요.</p>
    <fieldset disabled={busy} className="space-y-4">
      <form className="flex flex-wrap items-center gap-3" onSubmit={e => {
        e.preventDefault(); inform(""); load({ q: String(new FormData(e.currentTarget).get("q")), offset: "0" });
      }}>
        {["검수 대기","공개 중"].map((label,i) => <button key={label} type="button" aria-pressed={query.live === String(i)}
          className="rounded-lg border px-4 py-2 aria-pressed:bg-blue-700 aria-pressed:text-white"
          onClick={() => { inform(""); load({ live: String(i), offset:"0" }); }}>{label}</button>)}
        <input className="ui-input max-w-sm" type="search" name="q" placeholder="주제 · 제목 · 기사 번호 · 판독 상태" aria-label="카드 검색"/>
        <button>검색 및 새로고침</button>
      </form>
      <p role="status" className="text-blue-800">{notice}</p>
      {page && <div className="flex gap-4 text-sm">
        <span>{page.total.toLocaleString()}장 중 {page.total ? offset+1 : 0}–{offset+page.cards.length}장</span>
        <button disabled={!offset} onClick={() => load({offset:String(offset-12)})}>이전</button>
        <button disabled={offset+12 >= page.total} onClick={() => load({offset:String(offset+12)})}>다음</button>
      </div>}
      {selected && <form key={selected.token} className="ui-card grid gap-6 p-5 lg:grid-cols-2"
        onSubmit={e => { e.preventDefault(); void decide(e.currentTarget); }}>
        <a href={selected.url} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="w-full" src={selected.url} alt={selected.title}/>
        </a>
        <div className="space-y-3">
          <button type="button" onClick={() => select(undefined)}>닫기 ×</button>
          <p className="text-amber-800">{selected.status} {selected.source}</p>
          {/^\d{17}$/.test(selected.id) && <a className="text-blue-700" target="_blank" rel="noreferrer"
            href={"https://www.bigkinds.or.kr/v2/news/newsDetailView.do?newsId=02100311."+selected.id}>기사 원문 보기 ↗</a>}
          {fields.map(([key,label,max]) => <label key={key} className="block text-sm">{label}
            {key === "text" ? <textarea required className="ui-input w-full" rows={4} name={key} readOnly={live} defaultValue={selected[key]} maxLength={max}/> :
              <input required className="ui-input w-full" name={key} readOnly={live} defaultValue={selected[key]} maxLength={max}
                type={key === "dateISO" ? "date" : "text"} pattern={key === "id" ? "[0-9]{17}" : undefined}/>}
          </label>)}
          {!live && <label className="block"><input required type="checkbox" name="verified"/> 기사 원문과 이미지의 수치·문구를 대조했습니다.</label>}
          <button className="rounded-lg bg-blue-700 px-5 py-3 text-white">{live ? "공개 취소" : "승인 및 공개"}</button>
        </div>
      </form>}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {page?.cards.map(card => <button key={card.token} className="ui-card p-3 text-left" onClick={() => {select(card); inform(""); window.scrollTo(0,0);}}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="aspect-[4/5] w-full object-contain" src={card.url} alt={card.title}/>
          <small className="text-blue-700">{card.topic} · {card.dateISO} · {card.status}</small>
          <strong className="block">{card.title}</strong>
        </button>)}
      </div>
    </fieldset>
  </section>;
}

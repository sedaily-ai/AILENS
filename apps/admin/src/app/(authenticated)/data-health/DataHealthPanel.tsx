"use client";

import { Catalog, RunHistory } from "./Catalog";
import { useState } from "react";
import type { DataHealth } from "@/lib/types";

type Props = {
  data?: DataHealth;
  state: "loading" | "ready" | "failed";
  refresh?: () => void;
};

function Status({ issues }: { issues: string[] }) {
  if (!issues.length) return <span className="text-emerald-700">확인 완료</span>;
  return <ul className="space-y-1 font-medium text-amber-800">
    {issues.map(issue => <li key={issue}>{issue}</li>)}
  </ul>;
}

export default function DataHealthPanel({ data, state, refresh }: Props) {
  const [tab, setTab] = useState(0);
  const keys = tab === 2;
  const runs = tab === 1;
  const [query, setQuery] = useState("");
  const [issuesOnly, setIssuesOnly] = useState(false);
  const feeds = data?.feeds ?? [];
  const registry = data?.keys ?? [];
  const published = data?.publication?.rows ?? [];
  const rows = keys ? registry : runs ? published : feeds;
  const filtered = rows.filter(row => {
    const fields = "source" in row ? [row.source, row.screen, row.name, ...row.issues]
      : "owner" in row ? [row.name, row.use, row.alias, row.owner, row.link, row.result, ...row.issues]
      : [row.label, row.alias, row.result];
    const flagged = "issues" in row ? row.issues.length > 0 : row.result !== "성공";
    return (!issuesOnly || flagged) && fields.join(" ").toLowerCase().includes(query.trim().toLowerCase());
  });
  const headings = keys
    ? ["저장 경로 / 용도", "연결 방식", "원천 수집", "담당 / 만료일", "최근 접근일", "점검 결과"]
    : runs ? ["수집 원천", "수집 결과", "자료 수", "호출 수", "수집 시각", "연결된 키"]
    : ["데이터 / 출처", "사용 화면", "기준일 / 범위", "응답 규모", "수집·발행 시각", "점검 결과"];
  const tabs = ["데이터 상태", "원천별 수집", "API 키 대장", "데이터 카탈로그", "수집 이력"];
  function select(index: number, search = "") {
    setTab(index);
    setQuery(search);
    setIssuesOnly(false);
  }

  return <section className="mx-auto max-w-7xl space-y-5 p-4 text-gray-900 sm:p-7" aria-busy={state === "loading"}>
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="mb-1 text-xs font-semibold tracking-widest text-blue-700">MY LENS</p>
        <h1 className="text-2xl font-bold tracking-tight">데이터 관리</h1>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
        {data && <span>{data.checked} 조회 · 한국 시간</span>}
        {refresh ? <button onClick={refresh} disabled={state === "loading"}
          className="rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">
          {state === "loading" ? "조회 중…" : "다시 점검"}
        </button> : <span>오프라인 미리보기</span>}
      </div>
    </header>
    {state === "failed" && <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">
      점검에 실패했습니다. {data && "이전 조회 결과를 표시합니다."} 잠시 후 다시 시도해 주세요.
    </p>}
    {data && <>
      {data.errors.length > 0 && <ul role="alert" className="space-y-1 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
        {data.errors.map(error => <li key={error}>{error}</li>)}
      </ul>}
      <dl className="ui-card grid gap-5 rounded-xl p-5 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["일괄 수집", data.pipeline ?? "시각 미제공"],
          ["최근 발행본 수집 성공", published.length ? published.filter(r => r.result === "성공").length + " / " + published.length : "조회 불가"],
          ["확인할 데이터", feeds.length ? feeds.filter(r => r.issues.length).length + " / " + feeds.length : "조회 불가"],
          ["확인할 키 경로", registry.length ? registry.filter(r => r.issues.length).length + " / " + registry.length : "조회 불가"],
        ].map(([label, value]) => <div key={label}>
          <dt className="text-xs text-gray-600">{label}</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
        </div>)}
      </dl>
      <div className="ui-card overflow-hidden rounded-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-wrap gap-x-4">
            {tabs.map((label, i) => <button key={label}
              aria-pressed={tab === i}
              className="border-b-2 border-transparent py-2 text-sm font-semibold text-gray-500 aria-pressed:border-blue-600 aria-pressed:text-blue-700"
              onClick={() => select(i)}>
              {label} {[feeds, published, registry, data.catalog?.series, data.catalog?.runs][i]?.length}
            </button>)}
          </div>
          {tab < 3 && <div className="flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={issuesOnly}
              onChange={e => setIssuesOnly(e.target.checked)} />확인 필요만</label>
            <input type="search" value={query} onChange={e => setQuery(e.target.value)}
              className="w-48 rounded-lg border border-gray-300 px-3 py-2"
              aria-label="목록 검색" placeholder={keys ? "키 이름, 용도, 담당 검색" : runs ? "원천, 결과, 키 검색" : "데이터, 출처, 화면 검색"} />
          </div>}
        </div>
        {tab === 3 ? <Catalog data={data.catalog} /> : tab === 4 ? <RunHistory data={data.catalog} /> : <>
        <div className="border-t border-gray-100 px-4 py-3 text-xs leading-5 text-gray-600">
          {keys ? <>기존 SSM 일괄 조회 <strong>{data.batchRead ?? "기록 미확인"}</strong> · 최근 7일 내 경로 조회 50건에서 확인한 운영 서버의 마지막 성공 시각입니다. 개별 키 접근일은 제공되지 않습니다.</>
            : runs ? <>발행 시각 <strong>{data.publication?.at ?? "미확인"}</strong> · 원천별 결과는 마지막 발행본 기준입니다. 키 이름을 누르면 대장에서 사용처를 확인할 수 있습니다.</>
            : <>MY LENS 응답 기준 <strong>{data.liveAt ?? "미확인"}</strong> · 화면에 표시할 수 있는 데이터 범위입니다.</>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-[13px] tabular-nums">
            <caption className="sr-only">{tabs[tab]}</caption>
            <thead className="ui-thead"><tr>{headings.map(title =>
              <th scope="col" className="px-4 py-3" key={title}>{title}</th>)}</tr></thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map(row => "label" in row ? <tr key={row.label} className="hover:bg-gray-50 [&>*]:px-4 [&>*]:py-3">
                <th scope="row" className="font-semibold">{row.label}</th>
                <td className={row.result === "성공" ? "text-emerald-700" : "font-semibold text-amber-800"}>{row.result}</td>
                <td>{row.count?.toLocaleString("ko-KR") ?? "—"}</td>
                <td>{row.calls ?? "—"}</td>
                <td>{row.at ?? "—"}</td>
                <td>{row.alias ? <button className="text-blue-700 hover:underline" onClick={() => select(2, row.alias ?? "")}>{row.alias}</button> : "—"}</td>
              </tr> : <tr key={row.name} className="hover:bg-gray-50 [&>*]:px-4 [&>*]:py-3">
                <th scope="row" className="font-semibold">{row.name}
                  <span className="mt-1 block text-xs font-normal text-gray-500">{"source" in row ? row.source : row.use}</span>
                </th>
                {"source" in row ? <>
                  <td>{row.screen}</td><td>{row.period || row.basis || "—"}</td>
                  <td>{row.count.toLocaleString("ko-KR")}{row.unit}</td><td>{row.collected ?? "—"}</td>
                </> : <>
                  <td>{row.link}</td>
                  <td>{row.result ? <button onClick={() => select(1, row.alias)}
                    className={row.result === "성공" ? "text-blue-700 hover:underline" : "text-amber-800 hover:underline"}>{row.result}</button> : "—"}</td>
                  <td>{row.owner ?? "—"}<span className="block text-xs text-gray-500">{row.expiry ?? "—"}</span></td>
                  <td>{row.accessed?.slice(0, 10) ?? "—"}</td>
                  <details className="ui-card rounded-xl p-4 text-sm">
        <summary className="cursor-pointer font-semibold">서비스별 운영 위치</summary>
        <dl className="mt-3 grid gap-3 text-gray-600 sm:grid-cols-2">
          <div><dt className="font-semibold">LENS 웹</dt><dd>브리핑 · 관심 조건 · 리포트 · 지표와 계산기</dd></div>
          <div><dt className="font-semibold">MY LENS 일일 수집</dt><dd>06시 수집 · 07시 실패 확인 · 기존 서버 실행</dd></div>
          <div><dt className="font-semibold">실시간 API</dt><dd>동네 혼잡도 · 주차 · 유가 · 지하철 · 기존 서버 실행</dd></div>
          <div><dt className="font-semibold">회원 API</dt><dd>로그인 · 조건 동기화 · 알림 설정 · 기존 서버 실행</dd></div>
        </dl>
      </details>
    </>}
                <td><Status issues={row.issues} /></td>
              </tr>)}
              {!filtered.length && <tr><td colSpan={headings.length} className="p-10 text-center text-gray-500">
                {rows.length ? "조건에 맞는 항목이 없습니다." : "조회된 항목이 없습니다."}
              </td></tr>}
            </tbody>
          </table>
        </div>
        <p className="border-t border-gray-100 p-4 text-xs leading-6 text-gray-600">
          {runs ? "호출 수는 수집기가 보고한 횟수입니다. 보관 자료를 쓰면 호출 없이도 결과가 있을 수 있습니다." : keys ? "공용 키는 만료 30일 전부터 표시합니다. 수집 결과는 연결된 원천 기준이며 개별 키의 인증 성공 여부는 별도 확인이 필요합니다. 키 값은 조회하지 않습니다."
            : "현재 공개 응답에 포함된 범위입니다. 환율·장보기·공개 목록은 7일, 주택가격지수는 21일, 공시는 3일을 넘으면 표시합니다."}
          {" "}— 표시는 정보가 없거나 조회할 수 없는 항목입니다.
        </p>
        </>}
      </div>
      <details className="ui-card rounded-xl p-4 text-sm">
        <summary className="cursor-pointer font-semibold">서비스별 운영 위치</summary>
        <dl className="mt-3 grid gap-3 text-gray-600 sm:grid-cols-2">
          <div><dt className="font-semibold">LENS 웹</dt><dd>브리핑 · 관심 조건 · 리포트 · 지표와 계산기</dd></div>
          <div><dt className="font-semibold">MY LENS 일일 수집</dt><dd>06시 수집 · 07시 실패 확인 · 기존 서버 실행</dd></div>
          <div><dt className="font-semibold">실시간 API</dt><dd>동네 혼잡도 · 주차 · 유가 · 지하철 · 기존 서버 실행</dd></div>
          <div><dt className="font-semibold">회원 API</dt><dd>로그인 · 조건 동기화 · 알림 설정 · 기존 서버 실행</dd></div>
        </dl>
      </details>
    </>}
  </section>;
}

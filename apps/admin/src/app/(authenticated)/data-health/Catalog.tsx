"use client";

import { useState } from "react";
import type { CatalogSeries, DataHealth } from "@/lib/types";

type Props = { data: DataHealth["catalog"] };
const format = (v: number) => v.toLocaleString("ko-KR", { maximumFractionDigits: 5 });

function Chart({ series }: { series: CatalogSeries }) {
  const { points, unit } = series;
  const values = points.map(p => p[1]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const x = (i: number) => 10 + i * 380 / (points.length - 1);
  const y = (v: number) => min === max ? 62 : 113 - 102 * (v - min) / (max - min);
  if (points.length < 2) return <p className="my-5 text-sm text-gray-500">관측값이 한 건이라 추이를 계산할 수 없습니다.</p>;
  return <figure className="my-4">
    <svg viewBox="0 0 400 124" className="w-full" role="img" aria-label={series.name + " 관측 순서별 추이"}>
      {[11, 62, 113].map(h => <path key={h} d={`M10 ${h} H390`} stroke="#e5e7eb" />)}
      <polyline points={points.map((p,i) => x(i)+","+y(p[1])).join(" ")}
        stroke="#2563eb" strokeWidth={2} strokeLinejoin="round" fill="none" />
      {points.map(([date, v, provisional], i) => <circle key={date} cx={x(i)} cy={y(v)}
        r={provisional || points.length < 20 || i === points.length - 1 ? 3.5 : 1}
        fill={provisional ? "#b45309" : "#2563eb"}>
        <title>{date} {format(v)}{unit}{provisional ? " 잠정" : ""}</title>
      </circle>)}
    </svg>
    <figcaption className="flex justify-between text-xs text-gray-500">
      <span>{points[0][0]}</span><span>관측 순서</span><span>{points[points.length - 1][0]}</span>
    </figcaption>
    <p className="mt-3 text-xs text-gray-600">최저 {format(min)}{unit} · 최고 {format(max)}{unit}</p>
  </figure>;
}

function Detail({ series }: { series: CatalogSeries }) {
  const { name, source, points, unit, cadence } = series;
  const [,value, provisional] = points[points.length - 1];
  return <article className="min-w-0 p-5">
    <p className="text-xs text-blue-700">{source} · {cadence} 기준</p>
    <h2 className="mt-2 text-lg font-semibold">{name}</h2>
    <p className="mt-2 text-2xl font-bold tabular-nums">{format(value)}<span className="ml-1 text-sm">{unit}</span>
      {provisional && <span className="ml-2 text-sm text-amber-700">잠정</span>}
    </p>
    <Chart series={series} />
    <div className="max-h-60 overflow-auto">
      <table className="w-full text-left text-xs tabular-nums">
        <thead className="sticky top-0 bg-gray-50"><tr><th className="p-2">기준일</th>
          <th className="p-2 text-right">관측값 ({unit})</th></tr></thead>
        <tbody>{points.slice().reverse().map(([date, v, temp]) =>
          <tr key={date} className="border-b border-gray-100"><td className="p-2">{date}
            {temp && <span className="ml-2 text-amber-700">잠정</span>}</td>
            <td className="p-2 text-right">{format(v)}</td></tr>)}</tbody>
      </table>
    </div>
  </article>;
}

export function Catalog({ data }: Props) {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("전체");
  const [code, setCode] = useState("yen");
  if (!data?.series.length) return <p className="p-6 text-sm">보관된 시계열이 없습니다. 수집기와 카탈로그 연결을 확인하세요.</p>;
  const series = data.series;
  const topics = ["전체", ...new Set(series.map(r => r.topic))];
  const rows = series.filter(r => (topic === "전체" || topic === r.topic) &&
    [r.name,r.topic,r.source,r.code].join(" ").toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b) => b.points.length - a.points.length || a.name.localeCompare(b.name, "ko"));
  const active = rows.find(r => r.code === code) ?? rows[0];
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3 border-y border-gray-100 bg-gray-50 p-4 text-sm">
      <div className="flex flex-wrap gap-1">{topics.map(t => <button key={t} aria-pressed={topic === t}
        onClick={() => setTopic(t)} className="rounded-lg px-3 py-2 text-gray-600 aria-pressed:bg-gray-900 aria-pressed:text-white">
        {t} {t === "전체" ? series.length : series.filter(r => r.topic === t).length}
      </button>)}</div>
      <input type="search" value={query} onChange={e => setQuery(e.target.value)} aria-label="시계열 검색"
        className="rounded-lg border border-gray-300 bg-white px-3 py-2" placeholder="지표, 지역, 출처 검색" />
    </div>
    <div className="grid lg:grid-cols-[1.35fr_1fr]">
      <div className="border-b border-gray-100 lg:border-r lg:border-b-0">
        <p className="p-4 text-xs text-gray-600">시계열 {rows.length}개 · 관측값 {format(rows.reduce((s,r) => s+r.points.length, 0))}건 · 보유 기간은 첫 관측일부터 마지막 관측일까지입니다.</p>
        <div className="max-h-64 overflow-y-auto lg:max-h-[550px]">
          {rows.map(r => <button key={r.code} aria-pressed={active.code === r.code} onClick={() => setCode(r.code)}
            className="flex w-full items-center justify-between gap-2 border-t border-gray-100 px-4 py-3 text-left text-sm hover:bg-gray-50 aria-pressed:bg-blue-50 aria-pressed:text-blue-800">
            <span><strong className="font-semibold">{r.name}</strong>
              <span className="mt-1 block text-xs text-gray-500">{r.source} · {r.points[0][0]}{r.points.length > 1 && " ~ " + r.points[r.points.length - 1][0]}</span>
            </span>
            <span className="shrink-0 text-xs">{r.points.length}건</span>
          </button>)}
          {!active && <p className="p-6 text-sm">검색 결과가 없습니다.</p>}
        </div>
      </div>
      {active && <Detail key={active.code} series={active} />}
    </div>
  </>;
}

export function RunHistory({ data }: Props) {
  if (!data?.runs.length) return <p className="p-6 text-sm">저장된 수집 이력이 없습니다.</p>;
  return <div className="text-sm">
    <p className="bg-gray-50 px-4 py-3 text-xs text-gray-600">이력 저장을 시작한 뒤 확인된 발행본과 실패 기록을 최근 30건까지 표시합니다. 발행 시각은 한국 시간입니다.</p>
    {data.runs.map((run, i) => <details key={run.at + run.status + i} open={i === 0} className="border-t border-gray-100 p-4">
      <summary className="cursor-pointer font-semibold">{run.at} · {run.status === "published"
        ? "발행 완료 · 원천 " + run.sources.filter(r => r.result === "성공").length + "/" + run.sources.length + " 성공"
        : run.status === "failed" ? "수집 실패" : "이력 저장 실패"}</summary>
      <div className="mt-3 grid gap-x-6 md:grid-cols-2">{run.sources.map(r =>
        <div key={r.name} className="flex justify-between gap-2 border-t border-gray-100 py-2">
          <span>{r.name}</span><span className={r.result === "성공" ? "text-gray-600" : "font-semibold text-amber-800"}>
            {r.result} · {r.count === null ? "—" : format(r.count)+"건"}</span>
        </div>)}</div>
    </details>)}
  </div>;
}

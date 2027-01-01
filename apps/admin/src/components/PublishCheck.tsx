"use client";

import { useState } from "react";
import { adminApi } from "@/lib/adminClient";
import type { PublishPrecheck } from "@/lib/types";

/* 발행 전 점검 — 강조 기호가 그대로 보일 곳과, 원문보다 단정한 듯한 문장을 원문과 나란히 보여 준다.
   알려 주기만 한다. 글을 고치거나 발행을 막지 않으며, 걸린 것이 없으면 창 없이 바로 발행한다.
   점검은 저장된 글을 기준으로 한다(발행도 저장된 글이 나간다). */

type Pending = { publish: () => void; result: PublishPrecheck | null };

export function usePublishCheck() {
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);

  const check = async (postId: string, publish: () => void) => {
    setChecking(true);
    let result: PublishPrecheck | null = null;
    try {
      result = (await adminApi.precheckPost(postId)).precheck;
    } catch {
      // 점검을 못 한 사실을 창에서 알린다.
    } finally {
      setChecking(false);
    }
    if (result && !result.marks.length && !result.overstated.length && !result.note) publish();
    else setPending({ publish, result });
  };

  const dialog = pending && (
    <PublishCheckDialog
      result={pending.result}
      onClose={() => setPending(null)}
      onPublish={() => {
        setPending(null);
        pending.publish();
      }}
    />
  );
  return { check, checking, dialog };
}

function PublishCheckDialog({ result, onClose, onPublish }: { result: PublishPrecheck | null; onClose: () => void; onPublish: () => void }) {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="발행 전 점검" className="ui-card flex max-h-[86vh] w-full max-w-[760px] flex-col rounded-xl">
        <h2 className="border-b px-6 py-4 text-base font-bold text-gray-900" style={{ borderColor: "var(--border-hairline)" }}>발행 전 점검</h2>
        <div className="space-y-5 overflow-y-auto px-6 py-5 text-[13px] leading-[1.7] text-gray-800">
          {!result && <p>점검 결과를 가져오지 못했습니다. 글을 직접 확인한 뒤 발행해 주세요.</p>}
          {result?.note && <p>원문을 읽지 못해 단정 표현은 비교하지 못했습니다. {result.note}</p>}
          {!!result?.marks.length && (
            <section>
              <h3 className="font-semibold">강조 기호가 글자 그대로 보일 곳 {result.marks.length}군데</h3>
              <ul className="mt-1 list-disc pl-5">
                {result.marks.map((m, i) => <li key={i}><b>{m.format}</b> …{m.text}…</li>)}
              </ul>
            </section>
          )}
          {!!result?.overstated.length && (
            <section>
              <h3 className="font-semibold">원문보다 단정한 듯한 문장 {result.overstated.length}개</h3>
              <p className="text-gray-500">낱말로 비교한 결과라 틀릴 수 있습니다. 두 문장을 보고 판단해 주세요. 자동으로 고치지 않습니다.</p>
              <table className="mt-2 w-full table-fixed text-left">
                <thead className="ui-thead"><tr><th className="w-[72px] p-2">형식</th><th className="p-2">발행할 글</th><th className="p-2">원문</th></tr></thead>
                <tbody>
                  {result.overstated.map((p, i) => (
                    <tr key={i} className="border-t align-top" style={{ borderColor: "var(--border-hairline)" }}>
                      <td className="p-2 font-semibold">{p.format}</td><td className="p-2">{p.output}</td><td className="p-2 text-gray-600">{p.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t px-6 py-4" style={{ borderColor: "var(--border-hairline)" }}>
          <button type="button" autoFocus onClick={onClose} className="ui-btn ui-btn-ghost rounded-lg px-4 py-2 text-sm font-semibold">돌아가서 고치기</button>
          <button type="button" onClick={onPublish} className="ui-btn ui-btn-ok-soft rounded-lg px-4 py-2 text-sm font-semibold">그대로 발행</button>
        </div>
      </div>
    </div>
  );
}

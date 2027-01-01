import { useRef, useState } from "react";
import { baseEdit, picture, differences, type Work } from "./model";
import Image from "next/image";

export function Strip({
  work,
  version,
  active = -1,
  onSelect,
}: {
  work: Work;
  version: "A" | "B";
  active?: number;
  onSelect?: (n: number) => void;
}) {
  const story = work.story;
  return (
    <div className="tm-strip">
      {story.frames.map((frame, i) => {
        const edit = version === "B" ? work.edits[i] : baseEdit;
        const path = picture(frame, edit);
        const body = (
          <>
            <div className="tm-art">
              {path ? (
                <Image
                  width={850}
                  height={460}
                  unoptimized
                  alt={frame.text}
                  src={path}
                  style={{
                    transform: "scale(" + edit.zoom / 100 + ")",
                    transformOrigin: edit.x + "% " + edit.y + "%",
                  }}
                />
              ) : (
                <div className="tm-empty">
                  <b>{i + 1}컷 · 원화 대기</b>
                  <span>{["도입", "전환", "반응"][i]}</span>
                </div>
              )}
              {edit.lettering === "bubble" && frame.quote && (
                <span className="tm-balloon">
                  {frame.caption}
                  <small>{frame.quote}</small>
                </span>
              )}
            </div>
            {edit.lettering === "caption" && frame.caption && (
              <div className="tm-caption">
                {frame.quote ? (
                  <>
                    <b>{frame.quote}</b> “{frame.caption}”
                  </>
                ) : (
                  frame.caption
                )}
              </div>
            )}
          </>
        );
        return (
          <div key={i} style={{ paddingTop: edit.space + "px" }}>
            {onSelect ? (
              <button
                type="button"
                className="tm-frame"
                aria-label={version + "안 " + (i + 1) + "컷 선택"}
                aria-pressed={i === active}
                onClick={() => onSelect(i)}
              >
                {body}
                <span className="tm-count">{i + 1}</span>
              </button>
            ) : (
              body
            )}
          </div>
        );
      })}
      <div className="tm-folio">
        서울경제 타임머신　·　
        {story.frames.some((f, i) =>
          picture(f, version === "A" ? baseEdit : work.edits[i]),
        )
          ? story.id === "custom"
            ? "첨부 원화 · 검토용"
            : "AI 복원 상상도 · 검토용"
          : "콘티 · 검토용"}
      </div>
    </div>
  );
}

export function Compare({
  work,
  active,
  onSelect,
}: {
  work: Work;
  active?: number;
  onSelect?: (i: number) => void;
}) {
  return (
    <div className="tm-pair">
      {(["A", "B"] as const).map((v) => (
        <div key={v} className="tm-proof">
          <div className="tm-board-head">
            <strong>
              <i>{v}</i> {v === "A" ? "기준안" : "실험안"}
            </strong>
            <span>
              {v === "A"
                ? "원본 고정"
                : work.edits.filter((_, i) => differences(work, i).length)
                    .length + "컷 변경"}
            </span>
          </div>
          <Strip version={v} work={work} active={active} onSelect={onSelect} />
        </div>
      ))}
    </div>
  );
}

export function Phone({ work }: { work: Work }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [v, setV] = useState<"A" | "B">("B");
  return (
    <>
      <button className="tm-btn" onClick={() => modal.current?.showModal()}>
        <svg
          width="16"
          height="16"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <rect x="6" y="2" rx="2" width="12" height="20" />
          <path d="M10 18h4" />
        </svg>
        세로로 읽기
      </button>
      <dialog
        className="tm-dialog"
        ref={modal}
        aria-label="한 안씩 세로로 읽기"
      >
        <div className="tm-row">
          <div className="tm-segment">
            {(["A", "B"] as const).map((x) => (
              <button key={x} aria-pressed={x === v} onClick={() => setV(x)}>
                {x}안
              </button>
            ))}
          </div>
          <button className="tm-btn" onClick={() => modal.current?.close()}>
            닫기
          </button>
        </div>
        <div key={v} className="tm-scroll">
          <Strip work={work} version={v} />
        </div>
      </dialog>
    </>
  );
}

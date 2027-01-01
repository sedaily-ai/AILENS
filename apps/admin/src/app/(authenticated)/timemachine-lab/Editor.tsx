import { useState } from "react";
import {
  baseEdit,
  choices,
  differences,
  directions,
  examples,
  validPhoto,
  safeLink,
  type Edit,
  type Work,
} from "./model";
import { Compare, Phone } from "./Strip";

export function Upload({
  label,
  done,
}: {
  label: string;
  done: (file: string) => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function attach(file: File, input: HTMLInputElement) {
    setError("");
    if (!/^image\/(webp|jpeg|png)$/.test(file.type) || file.size > 12_000_000) {
      setError("12MB 이하의 JPG, WebP, PNG를 선택하세요.");
      return;
    }
    const url = URL.createObjectURL(file);
    setBusy(true);
    try {
      const photo = new window.Image();
      photo.src = url;
      await photo.decode();
      const scale = Math.min(
        1,
        1280 / Math.max(photo.naturalHeight, photo.naturalWidth),
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error();
      ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
      let data = canvas.toDataURL("image/webp", 0.91);
      if (!validPhoto(data)) data = canvas.toDataURL("image/jpeg", 0.82);
      if (!validPhoto(data)) throw new Error();
      if (input.isConnected) done(data);
    } catch {
      setError("그림을 읽지 못했습니다. 작은 JPG나 WebP로 다시 시도하세요.");
    } finally {
      URL.revokeObjectURL(url);
      setBusy(false);
    }
  }
  return (
    <label
      className="tm-upload"
      title="JPG · WebP · PNG, 12MB 이하. 검토용 사본으로 변환합니다."
    >
      {busy ? "읽는 중" : label}
      <input
        type="file"
        disabled={busy}
        accept="image/jpeg,image/webp,image/png"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void attach(file, event.target);
        }}
      />
      {error && (
        <span role="alert" className="tm-error">
          {error}
        </span>
      )}
    </label>
  );
}
type Props = {
  work: Work;
  index: number;
  select: (i: number) => void;
  change: (next: Work) => void;
  choose: (id: string) => void;
  save: () => void;
  busy: boolean;
  custom: boolean;
};
export function Editor({
  work,
  index: i,
  select,
  change,
  choose,
  save,
  busy,
  custom,
}: Props) {
  const { story, edits } = work,
    frame = story.frames[i],
    edit = edits[i],
    a = story.article;
  const delta = differences(work, i),
    url = safeLink(a.url);
  const update = (patch: Partial<Edit>) =>
    change({
      ...work,
      pick: "",
      edits: edits.map((e, n) => (n === i ? { ...e, ...patch } : e)),
    });
  const slider = (
    key: "space" | "zoom" | "x" | "y",
    title: string,
    min = 0,
    max = 100,
  ) => (
    <label className="tm-slider">
      <span>{title}</span>
      <input
        type="range"
        aria-label={title}
        min={min}
        max={max}
        value={edit[key]}
        onChange={(ev) => update({ [key]: ev.target.valueAsNumber })}
      />
      <output>
        {edit[key]}
        {key === "space" ? "px" : "%"}
      </output>
    </label>
  );
  return (
    <>
      <div className="tm-row tm-toolbar">
        <div className="tm-choice">
          <select
            aria-label="실험 주제"
            value={story.id}
            onChange={(e) => choose(e.target.value)}
          >
            {examples.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
            {custom && <option value="custom">내 기사로 만든 실험</option>}
          </select>
          <span>
            {a.date.replaceAll("-", ".")} {a.page ? a.page + "면" : ""}
          </span>
        </div>
        <Phone work={work} />
      </div>
      <div className="tm-layout">
        <div className="tm-main">
          <div className="tm-question">
            <span>비교 포인트</span>
            <b>{story.question}</b>
          </div>
          <Compare work={work} active={i} onSelect={select} />
          <p className="tm-hint">
            컷을 눌러 B안만 편집하세요. 원화는 12MB 이하의 JPG, PNG, WebP를
            검토용으로 줄여 넣습니다. 인물의 표정과 자세는 그림 연출입니다.
          </p>
        </div>
        <aside className="tm-panel">
          <div className="tm-box">
            <div className="tm-row">
              <h2>B안 편집</h2>
              <button className="tm-text" onClick={() => update(baseEdit)}>
                이 컷 초기화
              </button>
            </div>
            <div className="tm-segment">
              {edits.map((_, n) => (
                <button
                  key={n}
                  aria-pressed={n === i}
                  onClick={() => select(n)}
                >
                  {n + 1}컷{" "}
                  {differences(work, n).length > 0 && <i aria-label="변경됨" />}
                </button>
              ))}
            </div>
            <div className="tm-source">
              <div className="tm-row">
                <b>근거 {frame.line ? frame.line + "문단" : "발췌"}</b>
                {url && (
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    {a.page ? "원본 지면" : "기사 보기"} ↗
                  </a>
                )}
              </div>
              <blockquote>{frame.text}</blockquote>
              <small>{a.title}</small>
              {story.id === "custom" && (
                <small>입력한 원문과 일치 · 지면 별도 확인</small>
              )}
            </div>
            <div className="tm-row">
              <b>원화</b>
              {frame.other && (
                <div className="tm-segment tm-mini">
                  <button
                    aria-pressed={!edit.alternative && !edit.replacement}
                    onClick={() =>
                      update({ alternative: false, replacement: "" })
                    }
                  >
                    기준
                  </button>
                  <button
                    aria-pressed={edit.alternative && !edit.replacement}
                    onClick={() =>
                      update({ alternative: true, replacement: "" })
                    }
                  >
                    대안
                  </button>
                </div>
              )}
              <Upload
                key={i + story.id}
                label={edit.replacement ? "다시 첨부" : "+ 파일 선택"}
                done={(file) =>
                  update({ replacement: file, alternative: false })
                }
              />
            </div>
            {edit.replacement && (
              <button
                className="tm-text"
                onClick={() => update({ replacement: "" })}
              >
                첨부한 원화 빼기
              </button>
            )}
            {(frame.art || edit.replacement) &&
              slider("zoom", "확대", 100, 200)}
            {edit.zoom > 100 && (frame.art || edit.replacement) && (
              <>
                {slider("x", "좌우 중심")}
                {slider("y", "상하 중심")}
              </>
            )}
            {slider("space", "앞 여백")}
            {frame.caption && (
              <div className="tm-segment">
                <button
                  aria-pressed={edit.lettering === "caption"}
                  onClick={() => update({ lettering: "caption" })}
                >
                  {frame.quote ? "인용 자막" : "자막"}
                </button>
                {frame.quote && (
                  <button
                    aria-pressed={edit.lettering === "bubble"}
                    onClick={() => update({ lettering: "bubble" })}
                  >
                    말풍선
                  </button>
                )}
                <button
                  aria-pressed={edit.lettering === "silent"}
                  onClick={() => update({ lettering: "silent" })}
                >
                  글 숨김
                </button>
              </div>
            )}
            <div className="tm-summary">
              {delta.join(" · ") || "현재 컷은 A안과 같습니다."}
            </div>
            <details>
              <summary>그림 제작 지시문 보기</summary>
              <p>
                기사와 구도를 반영한 초안입니다. 한글과 말풍선은 조판 단계에서
                넣습니다. 이미지 생성은 실행하지 않습니다.
              </p>
              <textarea
                readOnly
                aria-label="제작 지시문"
                onFocus={(e) => e.target.select()}
                rows={5}
                value={directions(work)[i]}
              />
            </details>
          </div>
          <div className="tm-box">
            <h2>검토안 만들기</h2>
            <div className="tm-segment">
              {(Object.keys(choices) as Array<keyof typeof choices>).map(
                (v) => (
                  <button
                    key={v}
                    aria-pressed={work.pick === v}
                    onClick={() => change({ ...work, pick: v })}
                  >
                    {choices[v]}
                  </button>
                ),
              )}
            </div>
            <input
              aria-label="작성자"
              placeholder="작성자 이름 또는 별칭"
              maxLength={40}
              value={work.author}
              onChange={(e) => change({ ...work, author: e.target.value })}
            />
            <textarea
              aria-label="선택 이유"
              placeholder="어느 컷이 왜 더 좋았나요?"
              rows={2}
              maxLength={600}
              value={work.reason}
              onChange={(e) => change({ ...work, reason: e.target.value })}
            />
            <button
              className="tm-btn tm-primary"
              disabled={busy}
              onClick={save}
            >
              검토함에 저장
            </button>
            <small>
              이 브라우저에 저장됩니다. 팀에는 검토 파일을 전달하세요.
            </small>
          </div>
        </aside>
      </div>
    </>
  );
}

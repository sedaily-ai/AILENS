import { useState } from "react";
import {
  choices,
  differences,
  download,
  safeLink,
  type Work,
  type RecordItem,
} from "./model";
import { Compare, Phone } from "./Strip";

type Props = {
  items: RecordItem[];
  busy: boolean;
  load: (file: File) => void;
  remove: (id: string) => void;
  reopen: (work: Work) => void;
  respond: (w: Work, review: RecordItem["review"]) => void;
};
export function Review({ items, load, busy, remove, reopen, respond }: Props) {
  const [selected, show] = useState("");
  const item = items.find((e) => e.id === selected) || items[0];
  return (
    <>
      <div className="tm-row tm-toolbar">
        <p>
          검토 파일을 전달받으면 여기서 열고 의견을 남기세요. 파일은 자동
          전송되지 않습니다.
        </p>
        <label className="tm-btn tm-file">
          검토 파일 불러오기
          <input
            type="file"
            accept=".json,application/json"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) {
                show("");
                load(f);
              }
            }}
          />
        </label>
      </div>
      {!item ? (
        <div className="tm-box tm-blank">
          <h2>저장한 검토안이 없습니다.</h2>
          <p>연출 비교에서 안을 고르고 이유를 기록하면 이곳에 남습니다.</p>
        </div>
      ) : (
        <div className="tm-review">
          <div className="tm-list">
            {items.map((it) => (
              <button
                key={it.id}
                aria-pressed={it === item}
                onClick={() => show(it.id)}
              >
                <small>
                  {it.review
                    ? it.review.result === "keep"
                      ? "채택 의견"
                      : "수정 의견"
                    : "검토 대기"}
                  　·　{it.work.author}
                </small>
                <strong>{it.work.story.label}</strong>
                <small>{new Date(it.saved).toLocaleString("ko-KR")}</small>
              </button>
            ))}
          </div>
          <Detail
            key={item.id}
            item={item}
            busy={busy}
            remove={remove}
            respond={respond}
            reopen={reopen}
          />
        </div>
      )}
    </>
  );
}
function Detail({
  item,
  busy,
  remove,
  respond,
  reopen,
}: Pick<Props, "busy" | "remove" | "respond" | "reopen"> & {
  item: RecordItem;
}) {
  const [name, setName] = useState(""),
    [note, setNote] = useState("");
  const { work: w, review } = item,
    { story } = w,
    { article: a } = story;
  const link = safeLink(a.url);
  return (
    <section className="tm-box">
      <div className="tm-row">
        <h2>{story.label}</h2>
        <Phone work={w} />
      </div>
      <p>{story.question}</p>
      <div className="tm-source">
        <strong>
          {w.pick && choices[w.pick]}　·　{w.author}
        </strong>
        <p>{w.reason}</p>
        {w.edits.map((_, i) => {
          const changes = differences(w, i);
          return changes.length ? (
            <small key={i}>
              {i + 1}컷　{changes.join(" · ")}
            </small>
          ) : null;
        })}
      </div>
      {review && (
        <div className="tm-source">
          <b>
            {review.result === "keep" ? "채택 의견" : "수정 의견"}　·　
            {review.by}
          </b>
          <p>{review.message}</p>
        </div>
      )}
      <div className="tm-row">
        <button className="tm-btn tm-primary" onClick={() => download(item)}>
          검토 파일 저장 ↓
        </button>
        <button className="tm-btn" onClick={() => reopen(w)}>
          복사해 다시 실험
        </button>
      </div>
      <details>
        <summary>기사와 컷별 근거 확인</summary>
        {story.id === "custom" && (
          <p>
            작업자가 넣은 원문입니다. 기사 번호와 실제 지면을 대조해 주세요.
          </p>
        )}
        <p>
          {a.date}　{a.title}　{a.id}{" "}
          {link && (
            <a href={link} target="_blank" rel="noopener noreferrer">
              출처 ↗
            </a>
          )}
        </p>
        {story.frames.map((f, i) => (
          <p key={i}>
            <b>{i + 1}컷　</b>
            {f.text}
          </p>
        ))}
        <blockquote>{a.body}</blockquote>
      </details>
      <Compare work={w} />
      <h2>검토 의견 추가</h2>
      <small>
        새 기록으로 남깁니다. 의견을 기록해도 이미지 생성과 발행은 실행되지
        않습니다.
      </small>
      <input
        maxLength={40}
        aria-label="검토자"
        placeholder="검토자 이름 또는 별칭"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <textarea
        rows={2}
        maxLength={600}
        aria-label="검토 의견"
        placeholder="채택 또는 수정 이유"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <div className="tm-row">
        <div className="tm-choice">
          {(["keep", "return"] as const).map((result) => (
            <button
              key={result}
              className="tm-btn"
              disabled={busy || !name.trim() || !note.trim()}
              onClick={() => respond(w, { by: name, result, message: note })}
            >
              {result === "keep" ? "채택 의견 저장" : "수정 의견 저장"}
            </button>
          ))}
        </div>
        <button
          className="tm-text tm-error"
          disabled={busy}
          onClick={() => {
            if (confirm("이 기기의 검토 기록 한 건을 삭제할까요?"))
              remove(item.id);
          }}
        >
          이 기록 삭제
        </button>
      </div>
    </section>
  );
}

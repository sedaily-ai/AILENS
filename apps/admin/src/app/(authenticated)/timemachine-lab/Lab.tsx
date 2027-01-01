"use client";
import { useEffect, useRef, useState } from "react";
import {
  examples,
  start,
  problem,
  download,
  readFile,
  type Work,
  type RecordItem,
  type Search,
} from "./model";
import { list, persist } from "./store";
import { Editor } from "./Editor";
import { SourceForm } from "./SourceForm";
import { Review } from "./Review";
import "./lab.css";

export default function Lab({ search }: { search?: Search }) {
  const root = useRef<HTMLDivElement>(null);
  const [screen, go] = useState(0);
  const [id, setId] = useState(examples[0].id);
  const [drafts, setDrafts] = useState<Record<string, Work>>(() =>
    Object.fromEntries(examples.map((e) => [e.id, start(e)])),
  );
  const [active, select] = useState(examples[0].focus);
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<RecordItem[]>([]);
  const [message, say] = useState("");
  const [offline, warn] = useState(false);
  const work = drafts[id];

  useEffect(() => {
    let cancelled = false;
    list()
      .then((saved) => {
        if (!cancelled)
          setItems((existing) => [
            ...existing,
            ...saved.filter((s) => !existing.some((row) => row.id === s.id)),
          ]);
      })
      .catch(() => {
        if (!cancelled) warn(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function move(screen: number) {
    say("");
    go(screen);
    const scroller = root.current?.closest("[data-lab-scroll]");
    if (scroller) scroller.scrollTop = 0;
    else window.scrollTo(0, 0);
  }
  function edit(next: Work) {
    setDrafts((prev) => ({ ...prev, [next.story.id]: next }));
    say("");
  }
  function open(next: Work) {
    edit(next);
    setId(next.story.id);
    select(next.story.focus);
    move(0);
  }
  async function store(entry: RecordItem) {
    setBusy(true);
    try {
      await persist(entry);
    } catch {
      warn(true);
      download(entry);
    } finally {
      setBusy(false);
    }
    setItems((prev) => [entry, ...prev]);
    move(2);
  }
  async function record(w: Work, review?: RecordItem["review"]) {
    const error = problem(w);
    if (error) {
      say(error);
      return;
    }
    await store({
      id: crypto.randomUUID(),
      saved: new Date().toISOString(),
      format: "lens.tm/1",
      work: w,
      review,
    });
  }
  async function importReview(file: File) {
    if (file.size > 11000000) {
      say("11MB 이하의 검토 파일을 선택하세요.");
      return;
    }
    try {
      const record = readFile(await file.text());
      if (items.some((r) => r.id === record.id)) {
        say("이미 검토함에 있는 파일입니다.");
        return;
      }
      await store(record);
    } catch (e) {
      say((e as Error).message);
    }
  }
  async function remove(id: string) {
    try {
      await persist(id);
      setItems((prev) => prev.filter((t) => t.id !== id));
      say("");
    } catch {
      say("기록을 지우지 못했습니다. 브라우저 저장 권한을 확인하세요.");
    }
  }

  return (
    <div className="tm-lab" ref={root}>
      <header className="tm-row">
        <div>
          <h1>타임머신 실험실</h1>
          <p>
            같은 기사를 세 컷으로 구성하고, 어느 연출이 더 잘 읽히는지
            비교합니다.
          </p>
        </div>
        <span className="tm-state">
          <i />
          시안 전용　·　생성 비용 없음
        </span>
      </header>
      <nav aria-label="타임머신 실험 메뉴">
        {["연출 비교", "새 기사로 실험", "검토함"].map((s, i) => (
          <button
            key={i}
            aria-current={screen === i ? "page" : undefined}
            onClick={() => move(i)}
          >
            {s}
            {i === 2 && <span>{items.length}</span>}
          </button>
        ))}
      </nav>
      {offline && (
        <div className="tm-alert" role="status">
          이 브라우저에 저장할 수 없습니다. 검토안을 만들면 파일로 내려받습니다.
          창을 닫기 전에 파일을 보관하세요.
        </div>
      )}
      {message && (
        <button className="tm-alert" role="alert" onClick={() => say("")}>
          {message}　×
        </button>
      )}
      {screen === 0 && (
        <Editor
          work={work}
          index={active}
          busy={busy}
          choose={(s) => open(drafts[s])}
          select={select}
          change={edit}
          custom={!!drafts.custom}
          save={() => record(work)}
        />
      )}
      <div hidden={screen !== 1}>
        <SourceForm
          search={search}
          begin={(s) => open(start(s, work.author))}
        />
      </div>
      {screen === 2 && (
        <Review
          key={items[0]?.id}
          items={items}
          busy={busy}
          load={importReview}
          remove={remove}
          respond={record}
          reopen={(w) => open({ ...w, pick: "", reason: "" })}
        />
      )}
    </div>
  );
}

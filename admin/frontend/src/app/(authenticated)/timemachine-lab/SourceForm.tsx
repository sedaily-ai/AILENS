import { useState } from "react";
import { examples, type Story, type Search } from "./model";
import { Upload } from "./Editor";

const blank = { id: "", title: "", date: "", url: "", body: "", page: 0 };
export function SourceForm({
  search,
  begin,
}: {
  search?: Search;
  begin: (s: Story) => void;
}) {
  const [keyword, setKeyword] = useState("월드컵");
  const [from, setFrom] = useState("2002-06-01"),
    [to, setTo] = useState("2002-06-30");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [items, setItems] = useState<
    Awaited<ReturnType<Search>>["articles"] | null
  >(null);
  const [article, setArticle] = useState(blank);
  const [selected, setSelected] = useState("");
  const [cuts, setCuts] = useState(["", "", ""]);
  const [art, setArt] = useState(["", "", ""]);
  const [question, setQuestion] = useState("");
  const [notice, setNotice] = useState("");
  async function find() {
    if (
      !keyword.trim() ||
      !from ||
      !to ||
      from > to ||
      from < "1990-01-01" ||
      Date.parse(to) - Date.parse(from) > 2196 * 86400000
    ) {
      setError(
        "검색어와 기간을 확인해 주세요. 1990년부터 한 번에 6년까지 검색할 수 있습니다.",
      );
      return;
    }
    setBusy(true);
    setItems(null);
    setError("");
    try {
      if (!search) throw new Error();
      const res = await search({
        q: keyword.trim(),
        from,
        to,
        sort: "relevance",
      });
      setItems(res.articles);
    } catch {
      setError(
        "검색 결과를 가져오지 못했습니다. 아래에 원문을 직접 붙여 넣을 수 있습니다.",
      );
    } finally {
      setBusy(false);
    }
  }
  function chooseArticle(a: typeof article) {
    if (
      (article.body || cuts.some(Boolean) || art.some(Boolean)) &&
      !confirm("작성 중인 기사와 세 컷을 새 기사로 바꿀까요?")
    )
      return;
    setArticle(a);
    setCuts(["", "", ""]);
    setArt(["", "", ""]);
    setSelected("");
    setNotice("");
    setQuestion("");
  }
  function submit() {
    if (
      !article.title.trim() ||
      !article.id.trim() ||
      !article.date ||
      !article.body.trim() ||
      article.body.length > 30000
    ) {
      setNotice(
        "기사 제목, 발행일, 기사 번호 또는 지면 정보와 원문을 확인하세요.",
      );
      return;
    }
    const bad = cuts.findIndex(
      (t) => !t.trim() || !article.body.includes(t.trim()),
    );
    if (bad >= 0) {
      setNotice(bad + 1 + "컷의 근거를 원문에서 그대로 골라 주세요.");
      return;
    }
    begin({
      id: "custom",
      article,
      label: article.title,
      question: question.trim() || "어느 쪽이 기사의 흐름을 더 잘 살리나요?",
      focus: 0,
      frames: cuts.map((text, i) => ({
        text: text.trim(),
        caption: text.trim(),
        line: 0,
        art: art[i],
        other: "",
        quote: null,
      })),
    });
  }
  return (
    <div className="tm-source-page">
      <section className="tm-box">
        <h2>1　서울경제 기사 고르기</h2>
        {search ? (
          <form
            className="tm-search"
            onSubmit={(e) => {
              e.preventDefault();
              find();
            }}
          >
            <input
              value={keyword}
              aria-label="기사 검색어"
              onChange={(e) => setKeyword(e.target.value)}
              maxLength={40}
              placeholder="검색어"
            />
            <input
              aria-label="검색 시작일"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              type="date"
            />
            <input
              aria-label="검색 종료일"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              type="date"
            />
            <button disabled={busy} className="tm-btn tm-primary">
              {busy ? "검색 중" : "검색"}
            </button>
          </form>
        ) : (
          <p>
            체험판에서는 수록한 기사를 선택하거나 아래에 원문을 붙여 넣으세요.
            백오피스에서는 기사 검색도 이용할 수 있습니다.
          </p>
        )}
        {error && (
          <p role="alert" className="tm-error">
            {error}
          </p>
        )}
        {items && (
          <div className="tm-results">
            {!items.length
              ? "검색 결과가 없습니다."
              : items.map((a) => (
                  <button
                    key={a.news_id}
                    onClick={() =>
                      chooseArticle({
                        title: a.title,
                        id: a.news_id,
                        date: a.published_at?.slice(0, 10) || "",
                        url: a.original_link || "",
                        body: a.content || "",
                        page: 0,
                      })
                    }
                  >
                    <span>{a.published_at?.slice(0, 10)}</span>
                    {a.title}
                  </button>
                ))}
          </div>
        )}
        <label>
          수록 기사 발췌 불러오기
          <select
            value=""
            onChange={(e) => {
              const s = examples.find((t) => t.id === e.target.value);
              if (s) chooseArticle({ ...s.article, page: 0 });
            }}
          >
            <option value="">기사 선택</option>
            {examples.map((s) => (
              <option key={s.id} value={s.id}>
                {s.article.date}　{s.article.title}
              </option>
            ))}
          </select>
        </label>
        <p>
          검색 본문은 일부만 제공될 수 있습니다. 지면을 대조한 뒤 필요한 원문을
          붙여 넣으세요.
        </p>
        <label>
          기사 제목
          <input
            maxLength={300}
            value={article.title}
            onChange={(e) => setArticle({ ...article, title: e.target.value })}
          />
        </label>
        <div className="tm-fields">
          <label>
            발행일
            <input
              type="date"
              value={article.date}
              onChange={(e) => setArticle({ ...article, date: e.target.value })}
            />
          </label>
          <label>
            기사 번호 또는 지면 정보
            <input
              maxLength={140}
              placeholder="발행일과 지면 번호"
              value={article.id}
              onChange={(e) => setArticle({ ...article, id: e.target.value })}
            />
          </label>
        </div>
        <label>
          기사 원문 · 필요한 부분만 입력
          <textarea
            value={article.body}
            rows={8}
            maxLength={30000}
            onChange={(e) => {
              setArticle({ ...article, body: e.target.value });
              setSelected("");
            }}
            onSelect={(e) => {
              const t = e.currentTarget;
              setSelected(
                t.value.slice(t.selectionStart, t.selectionEnd).trim(),
              );
            }}
          />
        </label>
        <small>
          검토 파일에는 입력 원문과 그림 사본이 들어갑니다. 외부 전달 전 권한을
          확인하세요.
        </small>
      </section>
      <section className="tm-box">
        <h2>2　세 컷의 근거 고르기</h2>
        <p>
          원문에서 문구를 드래그한 뒤 해당 컷에 넣으세요. 같은 문구를 여러
          구도로 시험해도 됩니다.
        </p>
        {cuts.map((text, i) => (
          <div key={i} className="tm-citation">
            <div className="tm-row">
              <b>
                {i + 1}컷　{["도입", "전환", "반응"][i]}
              </b>
              <button
                className="tm-text"
                disabled={!selected || selected.length > 110}
                onClick={() =>
                  setCuts(cuts.map((c, k) => (i === k ? selected : c)))
                }
              >
                선택한 문구 넣기
              </button>
            </div>
            <textarea
              aria-label={i + 1 + "컷 원문"}
              maxLength={110}
              rows={2}
              value={text}
              onChange={(e) =>
                setCuts(cuts.map((c, k) => (i === k ? e.target.value : c)))
              }
              placeholder="원문 그대로 110자 이내"
            />
            <div className="tm-row">
              <small
                className={
                  text.trim() && !article.body.includes(text.trim())
                    ? "tm-error"
                    : ""
                }
              >
                {!text.trim()
                  ? "근거 미선택"
                  : article.body.includes(text.trim())
                    ? "입력 원문과 일치"
                    : "원문에 없는 문구"}
              </small>
              {art[i] && (
                <button
                  className="tm-text"
                  onClick={() =>
                    setArt((prev) => prev.map((c, k) => (k === i ? "" : c)))
                  }
                >
                  원화 빼기
                </button>
              )}
              <Upload
                key={article.id + i}
                label={art[i] ? "기준 원화 교체" : "+ 기준 원화 (선택)"}
                done={(file) =>
                  setArt((prev) => prev.map((c, k) => (i === k ? file : c)))
                }
              />
            </div>
          </div>
        ))}
        {selected.length > 110 && (
          <p className="tm-error">한 컷에 110자까지 선택해 주세요.</p>
        )}
        <label>
          비교할 질문 (선택)
          <input
            value={question}
            maxLength={120}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="어느 순간에 시선이 머무나요?"
          />
        </label>
        <small>
          그림이 없으면 글로 구성한 콘티부터 비교합니다. JPG, WebP, PNG 파일은
          장당 12MB까지 첨부할 수 있습니다. 새 기사에서는 원문 자막만 쓸 수
          있습니다.
        </small>
        {notice && (
          <p className="tm-error" role="alert">
            {notice}
          </p>
        )}
        <button className="tm-btn tm-primary" onClick={submit}>
          이 기사로 실험 시작
        </button>
      </section>
    </div>
  );
}

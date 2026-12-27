"use client";

const cards = [
  { id: "fx-jpy", title: "엔화 환전", basis: "한국은행 · 원화 기준 100엔",
    question: "원화로 바꾸면 100엔은 얼마일까요? 여행에 쓸 금액을 골라 보세요.",
    matches: (text: string) => /엔화|엔저|엔고|원[·/]엔|일본\s*여행/.test(text) && /환전|엔화\s*(매수|매입)|100엔/.test(text) },
  { id: "basket-fruit", title: "장바구니", basis: "KAMIS · 서울 소매가격과 1년 전 가격",
    question: "서울에서 자주 사는 품목은 1년 전보다 얼마나 달라졌을까요? 아래에서 품목을 골라 보세요.",
    matches: (text: string) => /장바구니|생활물가|농산물|소매가격/.test(text) && /과일|채소|배추|양파|감귤|깐마늘|애호박/.test(text) },
] as const;

type Props = {
  text: string;
  source?: string | null;
  selected?: string;
  onChange: (id: string) => void;
};

export function MyLensPicker({text, source, selected, onChange}: Props) {
  const matches = cards.filter(c => c.matches(text.normalize("NFC")));
  const current = cards.find(c => c.id === selected);
  const valid = /^https:\/\/www\.sedaily\.com\/article\/\d{8}$/.test(source ?? "");
  return (
    <fieldset className="my-5 rounded-xl border border-slate-300 p-4 text-sm">
      <legend className="px-2 font-bold">MY LENS 연결</legend>
      <p aria-live="polite" className="mb-3">
        {matches.length ? "본문 추천 · " + matches.map(c => c.title).join(" · ") : "제목과 본문에 맞는 추천 카드가 없습니다."}
      </p>
      <div className="flex flex-wrap gap-4">
        {[...cards, {id:"none", title:"연결 안 함"}].map(c => (
          <label key={c.id} className="flex cursor-pointer items-center gap-1.5">
            <input type="radio" name="my-lens-card" checked={selected === c.id}
              onChange={() => onChange(c.id)} />{c.title}
          </label>
        ))}
      </div>
      {!selected && <p className="mt-3">미선택 시 기존 연결을 유지합니다. 신규 기사에는 자동으로 붙지 않습니다.</p>}
      {current && (
        <div className="mt-4 border-t-2 border-slate-800 pt-3" aria-label="카드 문구 미리보기">
          <strong>문구 미리보기 · {current.basis}</strong>
          <p className="mt-1">{current.question}</p>
          {!matches.includes(current) && <p role="alert">추천과 다른 카드입니다. 기사 주제와 비교 기준을 확인하세요.</p>}
          {!valid && <p role="alert">서울경제 원문 기사 주소가 없거나 형식이 맞지 않아 카드가 표시되지 않습니다.</p>}
          <p className="mt-2 text-xs">{current.id === "fx-jpy"
            ? "발행 후 MY LENS 정기 갱신 때 자동으로 연결됩니다. 일반 문단으로 구성된 레터에만 계산 카드가 표시됩니다."
            : "MY LENS에 기사와 카드가 등록되고 본문 배치 조건이 맞아야 독자에게 보입니다."}</p>
        </div>
      )}
    </fieldset>
  );
}

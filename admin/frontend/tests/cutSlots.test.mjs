import assert from "node:assert/strict";
import test from "node:test";
import {
  attachCuts, createSlots, fillEmptyPrompts, previewImages, receiveCut, requestCut,
} from "../src/components/WebtoonCutGenerator/cutSlots.ts";

const cut = {
  cut: 2, image_prompt: "초안", narration: "해설", caption: "자막", dialogue: [],
  title: "제목", title_keyword: "키워드", closing_caption: "마무리", image_seed: 0, negative_prompt: "제외",
};
const settings = { id: "test-1", model: "mock", bubbleDetect: false, bubbleStyle: true };

test("저장본은 여덟 칸 중 같은 번호에 복원하고 빈 칸만 명시적으로 채운다", () => {
  const slots = createSlots([cut], { 2: { imageUrl: "saved" }, 9: { imageUrl: "extra" } });
  assert.equal(Object.keys(slots).length, 8);
  assert.equal(slots[2].prompt, "");
  const filled = fillEmptyPrompts(slots);
  assert.equal(filled[2].prompt, "초안");
  assert.equal(slots[2].prompt, "");
  assert.deepEqual(previewImages(filled), [{ index: 2, url: "saved", caption: "해설" }]);
});

test("새 스토리보드는 직접 쓴 프롬프트와 결과 이미지를 보존하고 해설을 갱신한다", () => {
  const slots = createSlots([cut], { 2: { imageUrl: "saved" } });
  slots[2].prompt = "직접 수정";
  const next = fillEmptyPrompts(attachCuts(slots, [{ ...cut, narration: "새 해설" }]));
  assert.equal(next[2].prompt, "직접 수정");
  assert.equal(next[2].status, "done");
  assert.equal(previewImages(next)[0].caption, "새 해설");
  assert.equal(slots[2].sourceCut.narration, "해설");
});

for (const id of ["test-1", "production"]) {
  test(id + " 생성 요청에 편집한 내용과 해당 카드의 설정만 담는다", () => {
    const slot = { ...createSlots([cut])[2], prompt: "편집한 장면" };
    const calls = [];
    const result = requestCut(slot, { ...settings, id }, (...args) => {
      calls.push(args);
      return { sent: true };
    });
    assert.deepEqual(result, { status: "pending", error: null });
    const metadata = { ...cut };
    delete metadata.image_prompt;
    assert.deepEqual(calls, [["cut_image", { model: "mock", cut: {
      ...metadata, test_id: id, scene: "편집한 장면", camera: "", bubble_detect: false, bubble_webtoon: true,
    } }]]);
  });
}

test("빈 입력과 생성 중인 칸은 요청하지 않고 전송 실패 시 재시도할 수 있다", () => {
  const slot = createSlots([])[1];
  assert.equal(requestCut(slot, settings, assert.fail), null);
  slot.prompt = "직접 입력";
  assert.equal(requestCut({ ...slot, status: "pending" }, settings, assert.fail), null);
  for (const tooLarge of [true, false]) {
    const result = requestCut(slot, settings, () => ({ sent: false, tooLarge, byteLength: 40000 }));
    assert.equal(result.status, "error");
    assert.match(result.error, tooLarge ? /너무 커서/ : /연결이 끊어/);
  }
});

test("다른 카드의 응답과 범위 밖 컷은 무시하고 성공한 컷만 번호순으로 미리 본다", () => {
  const slots = createSlots([cut], { 8: { imageUrl: "last", caption: "끝" } });
  const msg = { type: "cut_image", cut: 2, test_id: "production", image_url: "result", text_caption: false };
  assert.equal(receiveCut(slots, "test-1", msg), slots);
  assert.equal(receiveCut(slots, "production", { ...msg, cut: 9 }), slots);
  const failed = receiveCut(slots, "production", { ...msg, type: "cut_image_error", error: "실패" });
  assert.equal(failed[2].status, "error");
  const done = receiveCut(failed, "production", msg);
  assert.equal(done[2].error, null);
  assert.deepEqual(previewImages(done), [
    { index: 2, url: "result", caption: undefined }, { index: 8, url: "last", caption: "끝" },
  ]);
});

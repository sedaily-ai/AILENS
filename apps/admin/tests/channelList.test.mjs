import assert from "node:assert/strict";
import test from "node:test";
import { deleteSelected, listUrl, readFilters, toggleIds } from "../src/components/ContentTable/channelList.ts";

for (const channel of ["lens", "video", "webtoon"]) {
  test(`${channel} 목록의 기간·상태·검색·정렬·페이지 복원`, () => {
    const params = new URLSearchParams("status=draft&from=2027-01-01&to=2027-01-02&sort=asc&q=한글%26A&page=2");
    const filters = readFilters(params);
    const url = new URL(listUrl(channel, filters), "https://example.org");
    assert.equal(url.pathname, "/" + channel);
    assert.deepEqual([...url.searchParams], [...params]);
  });
}

test("기본 필터와 잘못된 페이지 번호는 주소에서 제외", () => {
  assert.equal(listUrl("lens", readFilters(new URLSearchParams("page=-1"))), "/lens");
});

test("현재 페이지를 전체 선택하고 해제해도 다른 페이지의 선택은 유지", () => {
  const original = new Set(["a", "c"]);
  const all = toggleIds(original, ["a", "b"]);
  assert.deepEqual(all, new Set(["a", "b", "c"]));
  assert.deepEqual(toggleIds(all, ["a", "b"]), new Set(["c"]));
  assert.deepEqual(toggleIds(original, ["c"]), new Set(["a"]));
  assert.deepEqual(original, new Set(["a", "c"]));
});

test("빈 선택은 확인 없이 종료하고 취소하면 삭제하지 않는다", async () => {
  const calls = [];
  const remove = async id => calls.push(id);
  assert.equal(await deleteSelected(new Set(), assert.fail, remove), null);
  assert.equal(await deleteSelected(new Set(["a"]), () => false, remove), null);
  assert.deepEqual(calls, []);
});

test("확인한 ID만 한 번씩 삭제하고 일부 실패해도 나머지 결과를 집계", async () => {
  const ids = new Set(["a", "b", "c"]);
  const calls = [];
  const result = await deleteSelected(ids, () => true, async id => {
    calls.push(id);
    ids.add("d");
    if (id === "b") throw new Error("실패");
  });
  assert.deepEqual(calls, ["a", "b", "c"]);
  assert.deepEqual(result, { deleted: 2, failed: 1 });
});

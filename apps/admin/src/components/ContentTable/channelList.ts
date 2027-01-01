import type { DateRange } from "../DateRangeCalendar";

export type Channel = "lens" | "video" | "webtoon";

export function readFilters(params: Pick<URLSearchParams, "get">) {
  const page = Number.parseInt(params.get("page") ?? "", 10);
  const dateRange: DateRange = { from: params.get("from") || null, to: params.get("to") || null };
  const sortDir: "asc" | "desc" = params.get("sort") === "asc" ? "asc" : "desc";
  return {
    status: params.get("status") ?? "",
    dateRange,
    sortDir,
    search: params.get("q") ?? "",
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

export function listUrl(channel: Channel, filters: ReturnType<typeof readFilters>) {
  const { status, dateRange, sortDir, search, page } = filters;
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (dateRange.from) params.set("from", dateRange.from);
  if (dateRange.to) params.set("to", dateRange.to);
  if (sortDir === "asc") params.set("sort", sortDir);
  if (search) params.set("q", search);
  if (page > 1) params.set("page", String(page));
  return params.size ? `/${channel}?${params}` : `/${channel}`;
}

export function toggleIds(selected: Set<string>, ids: string[]) {
  const next = new Set(selected);
  const remove = ids.every(id => selected.has(id));
  for (const id of ids) {
    if (remove) next.delete(id);
    else next.add(id);
  }
  return next;
}

export async function deleteSelected(
  selected: Set<string>,
  confirmDelete: (message: string) => boolean,
  deletePost: (id: string) => Promise<unknown>,
) {
  const ids = [...selected];
  if (!ids.length || !confirmDelete(`선택한 ${ids.length}건을 삭제할까요? 되돌릴 수 없습니다.`)) return null;
  const results = await Promise.allSettled(ids.map(async id => deletePost(id)));
  const failed = results.filter(r => r.status === "rejected").length;
  return { deleted: ids.length - failed, failed };
}

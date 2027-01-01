"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { adminApi } from "@/lib/adminClient";
import { useReloadOnVisible } from "@/lib/useReloadOnVisible";
import { useToast } from "@/components/Toast";
import type { CmsPost } from "@/lib/types";
import type { DateRange } from "../DateRangeCalendar";
import { type Channel, deleteSelected, listUrl, readFilters, toggleIds } from "./channelList";

export function useChannelList(channel: Channel) {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const [initial] = useState(() => readFilters(params));
  const [filters, setFilters] = useState(initial);
  const { status, dateRange, search } = filters;
  const [selected, setSelected] = useState(new Set<string>());
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const visible = useReloadOnVisible();
  const [posts, setPosts] = useState<CmsPost[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fetchedKey, setFetchedKey] = useState("");
  const requestKey = JSON.stringify([channel, status, dateRange, visible, reload]);

  // 표가 필터와 페이지를 함께 바꾼 뒤 최종 값만 URL에 쓴다. 최초 진입 시 panel은 보존한다.
  useEffect(() => {
    if (filters !== initial) router.replace(listUrl(channel, filters), { scroll: false });
  }, [channel, filters, initial, router]);

  useEffect(() => {
    let cancelled = false;
    adminApi.listPosts({ channel, status: status || undefined, limit: 200 })
      .then(({ posts }) => {
        if (cancelled) return;
        const { from, to } = dateRange;
        setPosts(posts.filter(p => {
          const date = p.publish_date ?? "";
          return !from || (date >= from && (!to || date <= to));
        }));
        setError(null);
        setFetchedKey(requestKey);
      })
      .catch((err) => {
        if (cancelled) return;
        setError((err as Error).message);
        setFetchedKey(requestKey);
      });
    return () => { cancelled = true; };
  }, [channel, status, dateRange, requestKey]);

  const clear = () => setSelected(new Set<string>());
  const changeFilter = (change: { status: string } | { search: string } | { dateRange: DateRange }) => {
    clear();
    setFilters(prev => ({ ...prev, ...change, page: 1 }));
  };
  const toggle = (ids: string[]) => setSelected(prev => toggleIds(prev, ids));
  const bulkDelete = async () => {
    if (busy) return;
    const result = await deleteSelected(selected, message => {
      if (!window.confirm(message)) return false;
      setBusy(true);
      return true;
    }, adminApi.deletePost);
    if (!result) return;
    setBusy(false);
    clear();
    setReload(k => k + 1);
    const { deleted, failed } = result;
    if (failed) toast.show(`${deleted}건 삭제, ${failed}건 실패`, "error");
    else toast.show(`${deleted}건 삭제했습니다`, "success");
  };

  const query = search.trim().toLowerCase();
  return {
    error,
    visibleCount: posts ? posts.filter(p => p.headline.toLowerCase().includes(query)).length : null,
    bulk: { count: selected.size, busy, onDelete: bulkDelete, onClear: clear },
    table: {
      ...filters, posts, selected, loading: fetchedKey !== requestKey,
      onStatusChange: (status: string) => changeFilter({ status }),
      onSearchChange: (search: string) => changeFilter({ search }),
      onDateRangeChange: (dateRange: DateRange) => changeFilter({ dateRange }),
      onToggleSort: () => setFilters(prev => ({
        ...prev, sortDir: prev.sortDir === "desc" ? "asc" : "desc", page: 1,
      })),
      onPageChange: (update: number | ((page: number) => number)) => setFilters(prev => ({
        ...prev, page: typeof update === "function" ? update(prev.page) : update,
      })),
      onToggleOne: (id: string) => toggle([id]),
      onTogglePageAll: toggle,
    },
  };
}

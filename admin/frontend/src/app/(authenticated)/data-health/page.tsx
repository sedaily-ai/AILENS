"use client";

import { useEffect, useState } from "react";
import { adminApi } from "@/lib/adminClient";
import type { DataHealth } from "@/lib/types";
import DataHealthPanel from "./DataHealthPanel";

export default function DataHealthPage() {
  const [data, setData] = useState<DataHealth>();
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const controller = new AbortController();
    adminApi.getDataHealth(controller.signal).then((next) => {
      if (controller.signal.aborted) return;
      setData(next);
      setState("ready");
    }).catch(() => {
      if (!controller.signal.aborted) setState("failed");
    });
    return () => controller.abort();
  }, [revision]);

  return <DataHealthPanel data={data} state={state} refresh={() => {
    setState("loading");
    setRevision(n => n + 1);
  }} />;
}

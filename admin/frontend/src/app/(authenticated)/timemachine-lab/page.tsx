"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Keep direct links working without mounting a second copy of the editor.
export default function TimemachineLabPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/posts?panel=chat&tab=timemachine");
  }, [router]);
  return <p>타임머신 실험실을 여는 중입니다.</p>;
}

"use client";

import { useEffect, useState } from "react";

export function useSuccessToast() {
  const [notice, setNotice] = useState<{ text: string } | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(null), 2500);
    return () => window.clearTimeout(timeout);
  }, [notice]);
  return {
    text: notice?.text,
    show: (text: string) => setNotice({ text }),
    clear: () => setNotice(null),
  };
}

export function SuccessToast({ text }: { text?: string }) {
  return <div className={`toast${text ? " show" : ""}`} role="status" aria-live="polite">{text}</div>;
}

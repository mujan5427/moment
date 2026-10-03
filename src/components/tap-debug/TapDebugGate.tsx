"use client";

import { useEffect, useState, type ComponentType } from "react";

/**
 * Loads the tap diagnostics chunk only when the URL has `?tapdebug=1`.
 * Otherwise this renders nothing and attaches no listeners.
 */
export function TapDebugGate() {
  const [Overlay, setOverlay] = useState<ComponentType | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tapdebug") !== "1") {
      return;
    }
    let cancelled = false;
    void import("./TapDebugOverlay").then((mod) => {
      if (!cancelled) setOverlay(() => mod.TapDebugOverlay);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!Overlay) return null;
  return <Overlay />;
}

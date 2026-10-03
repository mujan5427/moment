"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useCreateDraft } from "@/lib/drafts";
import {
  armTapDebug,
  nextTapSeq,
  subscribeTapDebugLines,
  subscribeTapToggles,
} from "@/components/tap-debug/tapDebugBus";

armTapDebug();

const EVENT_TYPES = [
  "touchstart",
  "touchend",
  "touchcancel",
  "pointerdown",
  "pointerup",
  "pointercancel",
  "mouseover",
  "mousedown",
  "mouseup",
  "click",
  "dblclick",
  "keydown",
  "focus",
  "focusin",
  "blur",
  "focusout",
] as const;

const ORANGE: [number, number, number] = [255, 133, 14];
const ORANGE_DARK: [number, number, number] = [234, 101, 16];

type LogEntry = { seq: number; t: number; line: string };

type Snapshot = {
  live: string;
  mismatch: boolean;
  signature: string;
  summaryText: string;
  summaryCount: number | null;
};

function parseSummaryCount(text: string): number | null {
  const compact = text.replace(/\s+/g, " ").trim();
  const zh = compact.match(/已選\s*(\d+)\s*天/);
  if (zh?.[1]) return Number(zh[1]);
  const en = compact.match(/(\d+)\s+days?\s+selected/i);
  if (en?.[1]) return Number(en[1]);
  if (compact.includes("還沒選日期") || compact.includes("No days yet")) return 0;
  return null;
}

function rgbOf(background: string): [number, number, number] | null {
  const match = background.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (!match?.[1] || !match[2] || !match[3]) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function nearOrange(background: string): boolean {
  const rgb = rgbOf(background);
  if (!rgb) return false;
  const distance = (target: [number, number, number]) =>
    Math.abs(rgb[0] - target[0]) + Math.abs(rgb[1] - target[1]) + Math.abs(rgb[2] - target[2]);
  return distance(ORANGE) < 48 || distance(ORANGE_DARK) < 48;
}

function dayOf(event: Event): string {
  if (!(event.target instanceof Element)) return "";
  return event.target.closest("[data-day]")?.getAttribute("data-day") ?? "";
}

function pointerTypeOf(event: Event): string {
  if (event instanceof PointerEvent) return event.pointerType;
  if (event instanceof TouchEvent) return "touch";
  if (event instanceof MouseEvent) return "mouse";
  return "";
}

function pointOf(event: Event): { x: string; y: string } {
  if (event instanceof TouchEvent) {
    const touch = event.changedTouches[0] ?? event.touches[0];
    if (!touch) return { x: "", y: "" };
    return { x: String(Math.round(touch.clientX)), y: String(Math.round(touch.clientY)) };
  }
  if (event instanceof MouseEvent) {
    return { x: String(Math.round(event.clientX)), y: String(Math.round(event.clientY)) };
  }
  return { x: "", y: "" };
}

function findCalendarRoot(): HTMLElement | null {
  const summary = document.querySelector("div[aria-live='polite']");
  if (!(summary instanceof HTMLElement)) return null;
  const sibling = summary.previousElementSibling;
  if (sibling instanceof HTMLElement && sibling.querySelector("[role='grid']")) {
    return sibling;
  }
  const grid = document.querySelector("[role='grid']");
  if (!(grid instanceof HTMLElement)) return null;
  let node: HTMLElement | null = grid;
  while (node && node.parentElement !== summary.parentElement) {
    node = node.parentElement;
  }
  return node instanceof HTMLElement && node.querySelector("[role='grid']") ? node : null;
}

function readSnapshot(dates: readonly string[]): Snapshot {
  const stateSet = new Set(dates);
  const buttons = [...document.querySelectorAll("button[data-day]")].filter(
    (node): node is HTMLButtonElement => node instanceof HTMLButtonElement,
  );
  const byIso = new Map<string, HTMLButtonElement>();
  for (const button of buttons) {
    const iso = button.getAttribute("data-day");
    if (iso) byIso.set(iso, button);
  }

  let domCount = 0;
  const domIsos = new Set<string>();
  for (const cell of document.querySelectorAll("[role='gridcell']")) {
    const selected =
      cell.getAttribute("data-selected") === "true" ||
      cell.getAttribute("aria-selected") === "true";
    if (!selected) continue;
    domCount += 1;
    const iso = cell.getAttribute("data-day");
    if (iso) domIsos.add(iso);
  }

  const summaryEl = document.querySelector("div[aria-live='polite']");
  const datesMode = summaryEl instanceof HTMLElement;
  const summaryText = summaryEl?.textContent?.replace(/\s+/g, " ").trim() ?? "";
  const summaryCount = summaryText ? parseSummaryCount(summaryText) : null;

  let paintCount = 0;
  let classCount = 0;
  const rows: string[] = [];
  const sigParts: string[] = [];
  let classPaintGap = false;
  let visibleGap = false;

  const isos = [...byIso.keys()].sort();
  for (const iso of isos) {
    const button = byIso.get(iso);
    if (!button) continue;
    const grid = button.closest("[role='gridcell']");
    const aria = grid?.getAttribute("aria-selected") ?? "";
    const dataSelected = grid?.getAttribute("data-selected") ?? "";
    const dataFocused = grid?.getAttribute("data-focused") ?? "";
    const rdpSelected = (grid?.className ?? "").split(/\s+/).includes("rdp-selected");
    const tokens = button.className.split(/\s+/).filter(Boolean);
    const bgClass = tokens.filter((token) => token.includes("bg-")).join(" ");
    const classSelected = tokens.includes("bg-primary");
    const bg = getComputedStyle(button).backgroundColor;
    const paintSelected = nearOrange(bg);
    if (classSelected) classCount += 1;
    if (paintSelected) paintCount += 1;
    const inState = stateSet.has(iso);
    const domSelected = aria === "true" || dataSelected === "true";
    const hover = button.matches(":hover");
    const focus = button.matches(":focus");
    const focusVisible = button.matches(":focus-visible");
    const active = button.matches(":active");
    const relevant =
      inState ||
      domSelected ||
      classSelected ||
      paintSelected ||
      dataFocused === "true" ||
      focus ||
      active ||
      hover;
    if (classSelected !== paintSelected) classPaintGap = true;
    if (inState !== domSelected) visibleGap = true;
    if (!relevant) continue;
    const diff = inState !== domSelected || classSelected !== paintSelected;
    const line = [
      iso,
      `aria=${aria || "-"}`,
      `data=${dataSelected || "-"}`,
      `rdp=${rdpSelected ? 1 : 0}`,
      `foc=${dataFocused || "-"}`,
      `class=${bgClass || "-"}`,
      `bg=${bg}`,
      `h=${hover ? 1 : 0}`,
      `f=${focus ? 1 : 0}`,
      `fv=${focusVisible ? 1 : 0}`,
      `a=${active ? 1 : 0}`,
      diff ? "DIFF" : "",
    ]
      .filter(Boolean)
      .join(" ");
    rows.push(line);
    sigParts.push(
      `${iso}:${aria}:${dataSelected}:${rdpSelected ? 1 : 0}:${classSelected ? 1 : 0}:${paintSelected ? 1 : 0}:${bg}:${focusVisible ? 1 : 0}:${hover ? 1 : 0}`,
    );
  }

  const visibleState = dates.filter((iso) => byIso.has(iso));
  if (visibleState.some((iso) => !domIsos.has(iso))) visibleGap = true;
  if ([...domIsos].some((iso) => !stateSet.has(iso))) visibleGap = true;
  const offscreen = dates.filter((iso) => !byIso.has(iso));
  const summaryGap = summaryCount !== null && summaryCount !== dates.length;
  const mismatch =
    datesMode && (summaryGap || visibleGap || classPaintGap || paintCount !== classCount);
  const reasons: string[] = [];
  if (summaryGap) reasons.push("summary!=state");
  if (visibleGap) reasons.push("dom!=state");
  if (classPaintGap || paintCount !== classCount) reasons.push("paint!=class");
  if (offscreen.length > 0) reasons.push(`offscreen=${offscreen.length}`);

  const liveLine = `state=${dates.length} dom=${domCount} paint=${paintCount} summary=${summaryCount ?? "-"}${
    mismatch ? ` MISMATCH ${reasons.join(" ")}` : " ok"
  }`;
  const stateLine = `state[${dates.length}]: ${dates.join(" ") || "-"}`;
  const disagreeFirst = [...rows].sort((a, b) => Number(b.includes(" DIFF")) - Number(a.includes(" DIFF")));
  return {
    live: [liveLine, stateLine, ...disagreeFirst].join("\n"),
    mismatch,
    signature: `${liveLine}|${sigParts.join(";")}`,
    summaryText,
    summaryCount,
  };
}

function dumpText(live: string, entries: readonly LogEntry[]): string {
  const lines = [...entries].sort((a, b) => a.seq - b.seq).map((entry) => `${entry.t} ${entry.line}`);
  return `${live}\n-- log --\n${lines.join("\n")}\n`;
}

export function TapDebugOverlay() {
  const { specificDates } = useCreateDraft();
  const datesRef = useRef(specificDates);
  datesRef.current = specificDates;

  const [live, setLive] = useState("state=0 dom=0 paint=0 summary=-");
  const [mismatch, setMismatch] = useState(false);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const logRef = useRef<LogEntry[]>([]);
  const liveRef = useRef(live);
  const sigRef = useRef("");
  const summaryRef = useRef<string | null>(null);
  const copyRef = useRef<HTMLTextAreaElement>(null);
  const publishRef = useRef<(reason: string) => void>(() => {});

  const push = useCallback((entry: LogEntry) => {
    const next = [...logRef.current, entry].slice(-400);
    logRef.current = next;
    setLog(next);
  }, []);

  const publish = useCallback(
    (reason: string) => {
      const snap = readSnapshot(datesRef.current);
      if (liveRef.current !== snap.live) {
        liveRef.current = snap.live;
        setLive(snap.live);
        setMismatch(snap.mismatch);
      }
      if (snap.summaryText !== summaryRef.current) {
        summaryRef.current = snap.summaryText;
        push({
          seq: nextTapSeq(),
          t: Math.round(performance.now()),
          line: `summary n=${snap.summaryCount ?? "-"} ${snap.summaryText || "-"}`,
        });
      }
      if (snap.signature !== sigRef.current) {
        sigRef.current = snap.signature;
        const head = snap.live.split("\n")[0] ?? "";
        push({
          seq: nextTapSeq(),
          t: Math.round(performance.now()),
          line: `snap ${reason} ${head}`,
        });
      }
    },
    [push],
  );
  publishRef.current = publish;

  useEffect(() => {
    push({
      seq: nextTapSeq(),
      t: Math.round(performance.now()),
      line: `commit n=${specificDates.length} ${specificDates.join(",") || "-"}`,
    });
    publishRef.current("commit");
  }, [specificDates, push]);

  useEffect(() => {
    return subscribeTapToggles((note) => {
      push({
        seq: note.seq,
        t: note.t,
        line: `toggle day=${note.day} before=${note.before.join(",") || "-"} after=${note.after.join(",") || "-"}`,
      });
      publishRef.current("event");
      requestAnimationFrame(() => publishRef.current("event"));
      window.setTimeout(() => publishRef.current("event"), 32);
      window.setTimeout(() => publishRef.current("event"), 250);
    });
  }, [push]);

  useEffect(() => {
    return subscribeTapDebugLines((note) => {
      push(note);
      publishRef.current("event");
    });
  }, [push]);

  useEffect(() => {
    const onEvent = (event: Event) => {
      const root = findCalendarRoot();
      if (!root || !(event.target instanceof Node) || !root.contains(event.target)) return;
      const seq = nextTapSeq();
      const t = Math.round(performance.now());
      const day = dayOf(event);
      const ptr = pointerTypeOf(event);
      const point = pointOf(event);
      const detail = event instanceof UIEvent ? String(event.detail) : "0";
      const trusted = event.isTrusted;
      const type = event.type;
      // Read preventDefault after the calendar's own capture listener has run.
      queueMicrotask(() => {
        push({
          seq,
          t,
          line: `${type} day=${day || "-"} ptr=${ptr || "-"} trusted=${trusted ? 1 : 0} detail=${detail || "0"} prevent=${event.defaultPrevented ? 1 : 0} x=${point.x || "-"} y=${point.y || "-"}`,
        });
        publishRef.current("event");
      });
      requestAnimationFrame(() => publishRef.current("event"));
      window.setTimeout(() => publishRef.current("event"), 32);
      window.setTimeout(() => publishRef.current("event"), 250);
    };

    // Window capture runs before a descendant stops the click, so a swallowed
    // compatibility click is still recorded.
    for (const type of EVENT_TYPES) window.addEventListener(type, onEvent, true);
    publishRef.current("poll");
    const interval = window.setInterval(() => {
      publishRef.current("poll");
    }, 200);
    return () => {
      window.clearInterval(interval);
      for (const type of EVENT_TYPES) window.removeEventListener(type, onEvent, true);
    };
  }, [push]);

  function onClear() {
    logRef.current = [];
    setLog([]);
    setCopyState("idle");
  }

  function onCopy() {
    const text = dumpText(liveRef.current, logRef.current);
    const area = copyRef.current;
    let legacy = false;
    if (area) {
      area.value = text;
      area.focus();
      area.select();
      area.setSelectionRange(0, text.length);
      try {
        legacy = document.execCommand("copy");
      } catch {
        legacy = false;
      }
    }
    const write = navigator.clipboard?.writeText;
    if (write) {
      void write.call(navigator.clipboard, text).then(
        () => setCopyState("copied"),
        () => setCopyState(legacy ? "copied" : "failed"),
      );
      return;
    }
    setCopyState(legacy ? "copied" : "failed");
  }

  const shown = [...log].reverse();
  const liveLines = live.split("\n");
  const liveHead = liveLines.slice(0, 2).join("\n");
  const liveCells = liveLines.slice(2).join("\n");
  const copyLabel =
    copyState === "copied" ? "Copied / 已複製" : copyState === "failed" ? "Copy failed" : "Copy / 複製紀錄";

  return (
    <div
      data-testid="tap-debug"
      style={{
        position: "fixed",
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 100,
        height: "45vh",
        display: "flex",
        flexDirection: "column",
        boxSizing: "border-box",
        background: "#ffffff",
        color: "#111111",
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
        fontSize: "10px",
        lineHeight: 1.25,
        borderTop: "2px solid #111111",
        boxShadow: "0 -6px 20px rgba(0,0,0,0.18)",
      }}
    >
      <div style={{ display: "flex", gap: "6px", padding: "4px 6px", borderBottom: "1px solid #cccccc" }}>
        <button
          type="button"
          onClick={onClear}
          style={{
            font: "inherit",
            padding: "4px 8px",
            border: "1px solid #111111",
            background: "#ffffff",
            color: "#111111",
          }}
        >
          Clear / 清除
        </button>
        <button
          type="button"
          onClick={onCopy}
          style={{
            font: "inherit",
            padding: "4px 8px",
            border: "1px solid #111111",
            background: "#ffffff",
            color: "#111111",
          }}
        >
          {copyLabel}
        </button>
      </div>
      <pre
        data-testid="tap-debug-log"
        style={{
          flex: 1,
          margin: 0,
          overflow: "auto",
          padding: "4px 6px 8px",
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
          background: mismatch ? "#ffe4e0" : "#ffffff",
        }}
      >
        {liveHead}
        {"\n-- log --\n"}
        {shown.map((entry) => `${entry.t} ${entry.line}`).join("\n")}
        {"\n-- cells --\n"}
        {liveCells}
      </pre>
      <textarea
        ref={copyRef}
        readOnly
        aria-hidden
        tabIndex={-1}
        defaultValue=""
        style={{
          position: "absolute",
          width: "1px",
          height: "1px",
          opacity: 0,
          left: 0,
          bottom: 0,
        }}
      />
    </div>
  );
}

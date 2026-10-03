"use client";

import { useEffect, useRef, type RefObject } from "react";
import { noteTapDebugLine } from "@/components/tap-debug/tapDebugBus";

/** Long enough to cover iOS's compatibility click after a double tap. */
const SUPPRESS_MS = 700;

function eventElement(target: EventTarget | null): Element | null {
  if (target instanceof Element) return target;
  if (target instanceof Node) return target.parentElement;
  return null;
}

function dayButtonFrom(target: EventTarget | null): HTMLButtonElement | null {
  const button = eventElement(target)?.closest("button[data-day]");
  if (!(button instanceof HTMLButtonElement)) return null;
  if (button.disabled || button.getAttribute("aria-disabled") === "true") return null;
  const cell = button.closest("[role='gridcell']");
  if (cell?.getAttribute("data-disabled") === "true") return null;
  return button;
}

function focusDay(root: HTMLElement, day: string) {
  const button = root.querySelector(`button[data-day="${CSS.escape(day)}"]`);
  if (!(button instanceof HTMLButtonElement) || button.disabled) return;
  button.focus({ preventScroll: true });
}

/**
 * Toggle the day under each touch or pen pointer, once.
 *
 * iOS Safari can send the compatibility click (often detail=2) and dblclick
 * to the previously tapped cell. The day is taken from the pointerdown target
 * and applied on the matching pointerup. Compatibility clicks whose target
 * is a day button (`button[data-day]`) are then swallowed for a short window
 * so react-day-picker's onClick does not run for that touch. Month navigation
 * and any other control are left alone. A click with detail 0 is keyboard
 * activation (Enter/Space) and is left alone, even inside the window. Mouse
 * clicks do not arm the window; they only get swallowed when a touch or pen
 * pointer already has.
 *
 * The window is armed on pointerdown as well as pointerup. The mis-targeted
 * click is delivered after the next touch's pointerdown, so clearing the
 * window there would let it through. A new touch's own click is swallowed
 * because its pointerup already toggled that day.
 */
export function useTouchDayToggle(
  onToggleDay: (day: string) => void,
): RefObject<HTMLDivElement | null> {
  const rootRef = useRef<HTMLDivElement>(null);
  const onToggleRef = useRef(onToggleDay);
  onToggleRef.current = onToggleDay;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const pending = new Map<number, string>();
    let suppressUntil = 0;
    let lastDay: string | null = null;

    const armSuppress = () => {
      suppressUntil = performance.now() + SUPPRESS_MS;
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "touch" && event.pointerType !== "pen") return;
      const button = dayButtonFrom(event.target);
      const day = button?.getAttribute("data-day");
      if (!day) {
        pending.delete(event.pointerId);
        return;
      }
      pending.set(event.pointerId, day);
      armSuppress();
    };

    const onPointerUp = (event: PointerEvent) => {
      const day = pending.get(event.pointerId);
      if (!day) return;
      pending.delete(event.pointerId);
      lastDay = day;
      armSuppress();
      onToggleRef.current(day);
      noteTapDebugLine(`touch-toggle day=${day}`);
      focusDay(root, day);
    };

    const onPointerCancel = (event: PointerEvent) => {
      if (!pending.has(event.pointerId)) return;
      pending.delete(event.pointerId);
    };

    const onClick = (event: MouseEvent) => {
      if (performance.now() >= suppressUntil) return;
      // Enter/Space on the focused day button dispatch a click with detail 0.
      // iOS compatibility clicks are detail 1 or 2.
      if (event.detail === 0) return;
      // The listener sits on the whole calendar. Only a day button's compat
      // click is swallowed; month navigation and other buttons pass through.
      const dayButton = eventElement(event.target)?.closest("button[data-day]");
      if (!(dayButton instanceof HTMLButtonElement)) return;
      const day = dayButton.getAttribute("data-day") ?? "";
      event.preventDefault();
      event.stopPropagation();
      noteTapDebugLine(`click suppressed day=${day || "-"} detail=${event.detail}`);
      if (lastDay) focusDay(root, lastDay);
    };

    root.addEventListener("pointerdown", onPointerDown, true);
    root.addEventListener("pointerup", onPointerUp, true);
    root.addEventListener("pointercancel", onPointerCancel, true);
    root.addEventListener("click", onClick, true);
    root.addEventListener("dblclick", onClick, true);
    return () => {
      root.removeEventListener("pointerdown", onPointerDown, true);
      root.removeEventListener("pointerup", onPointerUp, true);
      root.removeEventListener("pointercancel", onPointerCancel, true);
      root.removeEventListener("click", onClick, true);
      root.removeEventListener("dblclick", onClick, true);
    };
  }, []);

  return rootRef;
}

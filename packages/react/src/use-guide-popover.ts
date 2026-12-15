import { useLayoutEffect, useRef } from "react";

type Point = { x: number; y: number };
const margin = 12;
const clamp = (value: number, max: number) =>
  Math.max(margin, Math.min(value, max - margin));

// Anchor by the cursor tip. Prefer an unobstructed side of the control.
export function guidePlacement(
  rect: DOMRect,
  width: number,
  height: number,
  viewport: Point,
  avoid?: DOMRect,
) {
  const x = clamp(rect.right - 10 - width / 2, viewport.x - width);
  const y = clamp(rect.bottom - 7 - height / 2, viewport.y - height);
  const candidates = [
    { x, y: rect.bottom + 28 },
    { x, y: rect.top - height - 14 },
    { x: rect.right + 28, y },
    { x: rect.left - width - 14, y },
  ];
  const fits = candidates.filter(
    (p) =>
      p.x >= margin &&
      p.y >= margin &&
      p.x + width <= viewport.x - margin &&
      p.y + height <= viewport.y - margin,
  );
  // When the field is near a form edge, step past the footer or header
  // instead of covering the user's next input or Save button.
  if (avoid) {
    const outside = [
      {
        x,
        y: Math.max(avoid.bottom + margin, rect.bottom + 28),
        gap: avoid.bottom - rect.bottom,
      },
      { x, y: avoid.top - height - margin, gap: rect.top - avoid.top },
      {
        x: Math.max(avoid.right + margin, rect.right + 28),
        y,
        gap: avoid.right - rect.right,
      },
      { x: avoid.left - width - margin, y, gap: rect.left - avoid.left },
    ].filter(
      (p) =>
        p.gap <= 110 &&
        p.x >= margin &&
        p.y >= margin &&
        p.x + width <= viewport.x - margin &&
        p.y + height <= viewport.y - margin,
    );
    outside.sort((a, b) => a.gap - b.gap);
    if (outside.length) return { x: outside[0]!.x, y: outside[0]!.y };
  }
  const clear = fits.find(
    (p) =>
      !avoid ||
      p.x + width <= avoid.left ||
      p.x >= avoid.right ||
      p.y + height <= avoid.top ||
      p.y >= avoid.bottom,
  );
  return (
    clear ??
    fits[0] ?? {
      x,
      y: rect.top > viewport.y / 2 ? margin : viewport.y - height - margin,
    }
  );
}

export function useGuidePopover(
  panel: HTMLElement | null,
  target: HTMLElement | null,
  active: boolean,
) {
  const last = useRef<{ target: HTMLElement; point: Point } | null>(null);

  useLayoutEffect(() => {
    // A sheet transition can detach the old prompt before its ref update commits.
    if (
      !panel?.isConnected ||
      !panel.hasAttribute("popover") ||
      !panel.showPopover
    )
      return;
    // The native top layer escapes transformed and scrolling dialog ancestors
    // while retaining the original DOM order and modal focus scope.
    const setOpen = (open: boolean) => {
      if (!panel.isConnected || !panel.hasAttribute("popover")) return;
      try {
        if (open) panel.showPopover();
        else panel.hidePopover?.();
      } catch (error) {
        if (!(error instanceof DOMException)) throw error;
        // Keep the ordinary positioned prompt if the WebView rejects the top layer.
        panel.removeAttribute("popover");
      }
    };
    setOpen(true);
    return () => setOpen(false);
  }, [panel]);

  useLayoutEffect(() => {
    if (!panel?.isConnected) return;
    const anchor = active ? target : last.current?.target;
    let frame = 0;
    let animation: Animation | undefined;
    const place = () => {
      frame = 0;
      if (!panel.isConnected) return;
      const width = panel.offsetWidth;
      const height = panel.offsetHeight;
      const viewport = { x: window.innerWidth, y: window.innerHeight };
      if (!anchor?.isConnected) {
        const previous = last.current?.point;
        panel.style.left =
          clamp(previous?.x ?? (viewport.x - width) / 2, viewport.x - width) +
          "px";
        panel.style.top =
          clamp(previous?.y ?? viewport.y - height - 24, viewport.y - height) +
          "px";
        return;
      }
      const rect = anchor.getBoundingClientRect();
      if (!rect.width || !rect.height || anchor.closest("[data-ending-style]"))
        return;
      const avoid = anchor.closest(
        '[role="menu"], [role="dialog"], [role="alertdialog"]',
      );
      const point = guidePlacement(
        rect,
        width,
        height,
        viewport,
        avoid?.getBoundingClientRect(),
      );
      const previous = last.current;
      last.current = { target: anchor, point };
      panel.style.left = point.x + "px";
      panel.style.top = point.y + "px";
      panel.style.transformOrigin =
        clamp(rect.right - 10 - point.x, width) +
        "px " +
        clamp(rect.bottom - 7 - point.y, height) +
        "px";
      if (
        previous?.target === anchor ||
        !active ||
        !panel.animate ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        return;

      const dx = (previous?.point.x ?? point.x) - point.x;
      const dy = (previous?.point.y ?? point.y) - point.y;
      // Keep the invisible prompt from intercepting a click during travel.
      animation = panel.animate(
        [
          {
            pointerEvents: "none",
            opacity: previous ? 1 : 0,
            transform: `translate(${dx}px, ${dy}px) scale(1)`,
          },
          {
            offset: 0.16,
            opacity: 0,
            transform: `translate(${dx}px, ${dy}px) scale(.84)`,
          },
          {
            offset: 0.68,
            pointerEvents: "none",
            opacity: 0,
            transform: "scale(.84)",
          },
          {
            offset: 0.93,
            pointerEvents: "auto",
            opacity: 1,
            transform: "scale(1.02)",
          },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: 660, easing: "linear" },
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };
    place();
    const observer = new ResizeObserver(schedule);
    observer.observe(panel);
    if (anchor) observer.observe(anchor);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    document.addEventListener("transitionend", schedule, true);
    return () => {
      animation?.cancel();
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      document.removeEventListener("transitionend", schedule, true);
    };
  }, [panel, target, active]);
}

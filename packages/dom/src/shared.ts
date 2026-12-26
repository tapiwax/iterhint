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

export type Placement = {
  current: { target: HTMLElement; point: Point } | null;
};
export function openPanel(panel: HTMLElement | null) {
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
}
export function trackPanel(
  panel: HTMLElement | null,
  target: HTMLElement | null,
  active: boolean,
  last: Placement,
) {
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
}
export function spotlightMask(target: HTMLElement, hint: HTMLElement | null) {
  const rect = target.getBoundingClientRect();
  if (
    !rect.width ||
    !rect.height ||
    rect.right <= 0 ||
    rect.bottom <= 0 ||
    rect.left >= window.innerWidth ||
    rect.top >= window.innerHeight
  )
    return "";
  const top = document.elementFromPoint?.(
    rect.left + rect.width / 2,
    rect.top + rect.height / 2,
  );
  if (top && !target.contains(top)) return "";
  const light = (box: DOMRect) => {
    const cx = box.left + box.width / 2;
    const cy = box.top + box.height / 2;
    // Small controls get a round pool. Wider fields stretch it along their length.
    const rx = Math.max(148, box.width * 0.85 + 96);
    const ry = Math.max(140, box.height * 0.85 + 96);
    return `radial-gradient(ellipse ${rx}px ${ry}px at ${cx}px ${cy}px, black 48%, rgb(0 0 0 / 94%) 56%, rgb(0 0 0 / 50%) 74%, rgb(0 0 0 / 6%) 92%, transparent 100%)`;
  };
  const layers = ["linear-gradient(black 0 0) subtract", light(rect)];
  const message = hint?.getBoundingClientRect();
  if (message?.width && message.height) layers.push(light(message));
  return layers.join(", ");
}

export function usable(el: HTMLElement) {
  return (
    !el.closest(
      '[hidden],[inert],[aria-hidden="true"],[data-closed],[data-ending-style],:disabled,[aria-disabled="true"]',
    ) &&
    getComputedStyle(el).visibility === "visible" &&
    el.getClientRects().length > 0
  );
}

export function resolveTarget(
  nodes: HTMLElement[],
  key: string,
  fallback?: string,
  read = (el: HTMLElement) => el.dataset.ihKey,
) {
  let target = nodes.find((el) => read(el) === key && usable(el));
  let prerequisite: string | undefined;
  if (!target) {
    for (const node of nodes) {
      if (read(node) !== key) continue;
      const panel = node.closest("[hidden][id]");
      if (!panel) continue;
      target = Array.from(
        document.querySelectorAll<HTMLElement>(
          '[aria-controls][aria-expanded="false"]',
        ),
      ).find(
        (el) =>
          el.getAttribute("aria-controls")?.split(/\s+/).includes(panel.id) &&
          usable(el),
      );
      if (target) {
        prerequisite =
          target.dataset.ihExpand || "Expand this section to continue.";
        break;
      }
    }
  }
  const alternative = !target;
  if (!target && fallback)
    target = nodes.find((el) => read(el) === fallback && usable(el));
  return { target, prerequisite, alternative };
}

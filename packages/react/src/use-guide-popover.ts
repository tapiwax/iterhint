import { useLayoutEffect, useRef } from "react";
import { type Placement, openPanel, trackPanel } from "@iterhint/dom/shared";
export { guidePlacement } from "@iterhint/dom/shared";
export function useGuidePopover(
  panel: HTMLElement | null,
  target: HTMLElement | null,
  active: boolean,
) {
  const last = useRef<Placement["current"]>(null);
  useLayoutEffect(() => openPanel(panel), [panel]);
  useLayoutEffect(
    () => trackPanel(panel, target, active, last),
    [panel, target, active],
  );
}

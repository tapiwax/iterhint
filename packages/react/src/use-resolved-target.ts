import { useId, useState, useLayoutEffect } from "react";

function usable(el: HTMLElement) {
  return (
    !el.closest(
      '[hidden],[inert],[aria-hidden="true"],[data-closed],[data-ending-style],:disabled,[aria-disabled="true"]',
    ) &&
    getComputedStyle(el).visibility === "visible" &&
    el.getClientRects().length > 0
  );
}

export function useResolvedTarget(
  key: string | undefined,
  fallback: string | undefined,
  point: ((node: HTMLElement | null) => void) | undefined,
) {
  const owner = useId();
  const [result, setResult] = useState<{
    target: HTMLElement;
    prerequisite?: string;
    alternative: boolean;
  }>();
  useLayoutEffect(() => {
    if (!key || !point) {
      setResult(undefined);
      return;
    }
    let last: HTMLElement | undefined;
    function locate() {
      const nodes = Array.from(
        document.querySelectorAll<HTMLElement>("[data-ih-candidate]"),
      ).filter((el) => el.dataset.ihCandidate === owner);
      let target = nodes.find((el) => el.dataset.ihKey === key && usable(el));
      let prerequisite: string | undefined;
      if (!target) {
        for (const node of nodes) {
          if (node.dataset.ihKey !== key) continue;
          const panel = node.closest("[hidden][id]");
          if (!panel) continue;
          target = Array.from(
            document.querySelectorAll<HTMLElement>(
              '[aria-controls][aria-expanded="false"]',
            ),
          ).find(
            (el) =>
              el
                .getAttribute("aria-controls")
                ?.split(/\s+/)
                .includes(panel.id) && usable(el),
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
        target = nodes.find(
          (el) => el.dataset.ihKey === fallback && usable(el),
        );
      if (last !== target) {
        last?.removeAttribute("data-iterhint-target");
        last = target;
        target?.setAttribute("data-iterhint-target", "");
        point?.(target ?? null);
      }
      setResult((old) =>
        !target
          ? undefined
          : old?.target === target &&
              old.prerequisite === prerequisite &&
              old.alternative === alternative
            ? old
            : { target, prerequisite, alternative },
      );
    }
    locate();
    const observer = new MutationObserver(locate);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        "class",
        "hidden",
        "disabled",
        "aria-disabled",
        "aria-hidden",
        "inert",
        "aria-controls",
        "aria-expanded",
        "data-closed",
        "data-ending-style",
        "data-ih-key",
        "open",
      ],
    });
    window.addEventListener("resize", locate);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", locate);
      last?.removeAttribute("data-iterhint-target");
      point(null);
    };
  }, [key, fallback, point, owner]);
  return {
    result,
    bind: (id: string) =>
      key && (id === key || id === fallback)
        ? { "data-ih-candidate": owner, "data-ih-key": id }
        : {},
  };
}

import { useId, useState, useLayoutEffect } from "react";

import { resolveTarget } from "@iterhint/dom/shared";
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
      const { target, prerequisite, alternative } = resolveTarget(
        nodes,
        key!,
        fallback,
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

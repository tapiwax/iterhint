import { useLayoutEffect, useRef, useState } from "react";

export function useListScrollMask() {
  const ref = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState("fits");
  const refresh = () => {
    const viewport = ref.current;
    if (!viewport) return;
    setEdge(
      viewport.scrollHeight <= viewport.clientHeight + 1
        ? "fits"
        : viewport.scrollTop <= 1
          ? "start"
          : viewport.scrollHeight -
                viewport.clientHeight -
                viewport.scrollTop <=
              1
            ? "end"
            : "middle",
    );
  };
  useLayoutEffect(() => {
    const viewport = ref.current;
    if (!viewport) return;
    const resize = new ResizeObserver(refresh);
    resize.observe(viewport);
    Array.from(viewport.children).forEach((child) => resize.observe(child));
    const mutation = new MutationObserver(() => {
      resize.disconnect();
      resize.observe(viewport);
      Array.from(viewport.children).forEach((child) => resize.observe(child));
      refresh();
    });
    mutation.observe(viewport, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    window.addEventListener("resize", refresh);
    const frame = window.requestAnimationFrame(refresh);
    refresh();
    return () => {
      resize.disconnect();
      mutation.disconnect();
      window.removeEventListener("resize", refresh);
      window.cancelAnimationFrame(frame);
    };
  }, []);
  const maskImage =
    edge === "fits"
      ? "none"
      : edge === "start"
        ? "linear-gradient(to bottom, #000 0, #000 calc(100% - 1rem), transparent 100%)"
        : edge === "end"
          ? "linear-gradient(to bottom, transparent 0, #000 1rem, #000 100%)"
          : "linear-gradient(to bottom, transparent 0, #000 1rem, #000 calc(100% - 1rem), transparent 100%)";
  return {
    ref,
    edge,
    refresh,
    style: { maskImage, WebkitMaskImage: maskImage },
  };
}

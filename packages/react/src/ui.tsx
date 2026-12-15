"use client";
import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowRightIcon,
  CircleCheckIcon,
  CircleHelpIcon,
  MousePointer2Icon,
} from "lucide-react";
import { Dialog } from "@base-ui/react/dialog";
import { useListScrollMask } from "./use-list-scroll-mask.js";
import { useGuidePopover } from "./use-guide-popover.js";

export const GuideSlot = createContext<HTMLElement | null>(null);

export type GuideOption = {
  category?: string;
  recommended?: boolean;
  id?: string;
  title: string;
  description: string;
  stepCount?: number;
  start: () => void;
  initialFocus?: React.RefObject<HTMLElement | null>;
};

export type Completion = {
  message: string;
  suggestions: GuideOption[];
  dismiss: () => void;
};

function GuideList({
  options,
  suggested,
  select,
}: {
  options: GuideOption[];
  suggested: boolean;
  select: (task: GuideOption) => void;
}) {
  const id = useId();
  const fade = useListScrollMask();
  const [active, setActive] = useState(0);

  function navigate(event: React.KeyboardEvent<HTMLUListElement>) {
    if (
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    )
      return;
    const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
    const index = buttons.findIndex((button) => button === event.target);
    if (index < 0) return;
    let next: number;
    switch (event.key.toLowerCase()) {
      case "arrowdown":
      case "j":
        next = Math.min(index + 1, buttons.length - 1);
        break;
      case "arrowup":
      case "k":
        next = Math.max(index - 1, 0);
        break;
      case "home":
        next = 0;
        break;
      case "end":
        next = buttons.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    buttons[next]!.focus({ preventScroll: true });
  }

  return (
    <ul
      ref={fade.ref}
      style={fade.style}
      data-overflow-state={fade.edge}
      onScroll={fade.refresh}
      aria-label={suggested ? "Suggested guides" : "Available guides"}
      onKeyDown={navigate}
      className="ih-list"
    >
      {options.map((task, index) => (
        <li key={task.id ?? task.title}>
          {!suggested &&
            task.category &&
            options[index - 1]?.category !== task.category && (
              <h3 className="ih-category">{task.category}</h3>
            )}
          <button
            type="button"
            tabIndex={index === Math.min(active, options.length - 1) ? 0 : -1}
            aria-label={task.title}
            aria-describedby={`${id}-info-${index}`}
            onFocus={(event) => {
              setActive(index);
              event.currentTarget.scrollIntoView?.({
                block: "nearest",
                inline: "nearest",
              });
            }}
            onClick={() => select(task)}
            className="ih-option"
          >
            <span id={`${id}-info-${index}`} className="ih-copy">
              <span className="ih-text">
                <span aria-hidden className="ih-label">
                  {task.title}
                </span>
                <span className="ih-desc">
                  {task.recommended && !suggested && (
                    <strong>Recommended · </strong>
                  )}
                  {task.description}
                </span>
              </span>
              {task.stepCount != null && task.stepCount > 0 && (
                <span className="ih-count">
                  {task.stepCount} {task.stepCount === 1 ? "step" : "steps"}
                </span>
              )}
            </span>
            <ArrowRightIcon aria-hidden className="ih-arrow" />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function GuideMenu({
  tasks,
  completion,
  nested = false,
  searchable,
}: {
  tasks: GuideOption[];
  completion?: Completion;
  nested?: boolean;
  searchable?: boolean;
}) {
  const focus = useRef<GuideOption["initialFocus"]>(undefined);
  const slot = useContext(GuideSlot);
  const [choosing, setChoosing] = useState(false);
  const summary = !choosing && completion;
  const [query, setQuery] = useState("");
  const search = !summary && (searchable ?? (tasks.length > 8 || !!query));
  const filter = search ? query.trim().toLocaleLowerCase() : "";
  const visible = summary
    ? summary.suggestions
    : tasks
        .filter((t) =>
          [t.title, t.description, t.category]
            .join(" ")
            .toLocaleLowerCase()
            .includes(filter),
        )
        .sort((a, b) => Number(!!b.recommended) - Number(!!a.recommended));
  const close = () => {
    setQuery("");
    setChoosing(false);
    completion?.dismiss();
  };
  const firstGuide = useRef<HTMLDivElement>(null);
  const showAll = () => {
    setChoosing(true);
    requestAnimationFrame(() =>
      firstGuide.current?.querySelector("button")?.focus(),
    );
  };
  const trigger = (
    <Dialog.Trigger
      type="button"
      className="ih-trigger"
      title="Guide me"
      aria-label="Guide me"
    >
      <CircleHelpIcon />
    </Dialog.Trigger>
  );
  if (!tasks.length && !completion) return null;
  return (
    <Dialog.Root
      open={choosing || Boolean(completion)}
      onOpenChange={(open) => {
        if (!open) return close();
        focus.current = undefined;
        setChoosing(true);
      }}
    >
      {!nested &&
        tasks.length > 0 &&
        (slot ? createPortal(trigger, slot) : trigger)}
      <Dialog.Portal>
        <Dialog.Backdrop
          className="ih-backdrop"
          data-summary={Boolean(summary)}
        />
        <Dialog.Popup
          initialFocus={() =>
            firstGuide.current?.querySelector("button") ?? true
          }
          finalFocus={() => {
            const target = focus.current?.current;
            focus.current = undefined;
            return target ?? true;
          }}
          className="ih-panel"
        >
          <header className="ih-header">
            <Dialog.Title className="ih-title">
              {summary ? (
                <CircleCheckIcon aria-hidden className="ih-check" />
              ) : (
                <CircleHelpIcon aria-hidden className="ih-help" />
              )}
              {summary ? summary.message : "Guide me"}
            </Dialog.Title>
            <Dialog.Description>
              {summary && (
                <span className="ih-block">
                  {tasks.length
                    ? "Would you like help with another task?"
                    : "Task complete."}
                </span>
              )}
              {tasks.length
                ? "Use ↑ ↓ or J / K to move, Enter to start and Esc to close."
                : "Press Esc to close."}
            </Dialog.Description>
          </header>
          {search && (
            <input
              type="search"
              className="ih-search"
              placeholder="Search guides"
              aria-label="Search guides"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.nativeEvent.isComposing ||
                  e.altKey ||
                  e.ctrlKey ||
                  e.metaKey ||
                  !["ArrowDown", "Enter"].includes(e.key)
                )
                  return;
                e.preventDefault();
                const first = firstGuide.current?.querySelector("button");
                if (e.key === "Enter") first?.click();
                else first?.focus();
              }}
            />
          )}
          {search && !visible.length && (
            <p role="status">No matching guides. Try a different search.</p>
          )}
          <div ref={firstGuide} className="ih-body">
            <GuideList
              key={summary ? "summary" : "choices-" + filter}
              suggested={Boolean(summary)}
              options={visible}
              select={(task) => {
                setQuery("");
                focus.current = task.initialFocus;
                setChoosing(false);
                task.start();
              }}
            />
          </div>
          {summary && (
            <div className="ih-footer">
              {tasks.length > 0 && (
                <button type="button" onClick={showAll}>
                  All guides
                </button>
              )}
              <button type="button" onClick={close}>
                Dismiss
              </button>
            </div>
          )}
          <Dialog.Close type="button" className="ih-close" aria-label="Close">
            ×
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function useTaskGuide({ busy = false } = {}) {
  type State = "idle" | "active" | "paused" | "done";
  const [{ session, state }, update] = useState<{
    session: number;
    state: State;
  }>({ session: 0, state: "idle" });
  const complete = useCallback(() => {
    update((current) =>
      current.session === session && current.state !== "idle"
        ? { ...current, state: "done" }
        : current,
    );
  }, [session]);
  const [hint, setHint] = useState<HTMLElement | null>(null);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const active = state === "active";
  const running = active || state === "paused";
  useGuidePopover(hint, target, active);
  return {
    state,
    running,
    active,
    setHint,
    targetElement: target,
    start: () =>
      update((current) => ({ session: current.session + 1, state: "active" })),
    toggle: () => update({ session, state: active ? "paused" : "active" }),
    end: () => update({ session, state: "idle" }),
    complete,
    point: (selected: boolean) =>
      active && selected ? { ref: setTarget, "data-iterhint-target": "" } : {},
    cursor: active ? (
      <GuideCursor key={session} target={target} hint={hint} busy={busy} />
    ) : null,
  };
}

export type TaskGuide = ReturnType<typeof useTaskGuide>;

export function GuideHint({
  guide,
  step,
  total,
  children,
}: {
  guide: TaskGuide;
  step: number;
  total: number;
  children: React.ReactNode;
}) {
  if (!guide.running) return null;
  return (
    <div
      ref={guide.setHint}
      popover={
        typeof window !== "undefined" &&
        typeof HTMLElement.prototype.showPopover === "function"
          ? "manual"
          : undefined
      }
      role="group"
      aria-label="Guide instructions"
      className="ih-prompt"
    >
      <div className="ih-step" aria-hidden>
        <MousePointer2Icon className="ih-small" />
        Step {step} of {total}
        <span className="ih-dots">
          {Array.from({ length: total }, (_, index) => (
            <span key={index} data-filled={index < step} />
          ))}
        </span>
      </div>
      <div className="ih-message" role="status" aria-atomic="true">
        <span className="ih-sr">
          Step {step} of {total}.{" "}
        </span>
        {guide.active ? children : "Guide paused"}
      </div>
      <div className="ih-controls">
        <button type="button" onClick={guide.toggle}>
          {guide.active ? "Pause" : "Resume"}
        </button>
        <button type="button" onClick={guide.end}>
          End guide
        </button>
      </div>
    </div>
  );
}

// Keep one cursor mounted across dialog portals so it travels between targets.
function GuideCursor({
  target,
  hint,
  busy,
}: {
  target: HTMLElement | null;
  hint: HTMLElement | null;
  busy: boolean;
}) {
  const [position, setPosition] = useState({
    x: window.innerWidth - 80,
    y: 20,
  });
  useEffect(() => {
    if (!target) return;
    // A closing portal can report an empty or moving rectangle before its ref clears.
    // Keep the last destination until the next control has a usable layout.
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (
        !target.isConnected ||
        target.closest("[data-ending-style], [hidden]")
      )
        return;
      const rect = target.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = Math.max(0, Math.min(rect.right - 10, window.innerWidth - 28));
      const y = Math.max(0, Math.min(rect.bottom - 7, window.innerHeight - 28));
      setPosition((previous) =>
        previous.x === x && previous.y === y ? previous : { x, y },
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const onTransition = (event: TransitionEvent) => {
      if (event.target instanceof Element && event.target.contains(target))
        schedule();
    };
    target.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(target);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    document.addEventListener("transitionend", onTransition, true);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      document.removeEventListener("transitionend", onTransition, true);
    };
  }, [target]);
  const attention = useIdleAttention(target, hint, busy, position);
  return createPortal(
    <>
      {attention.mask && (
        <div
          aria-hidden="true"
          data-iterhint-spotlight=""
          style={{ mask: attention.mask }}
        />
      )}
      <div
        aria-hidden="true"
        data-iterhint-idle={attention.pulse || undefined}
        data-iterhint-cursor={target ? "tracking" : "waiting"}
        className="ih-cursor"
        style={{ transform: `translate3d(${position.x}px,${position.y}px,0)` }}
      >
        <span className="ih-pulse" />
        <MousePointer2Icon className="ih-pointer" />
      </div>
    </>,
    document.body,
  );
}

const quiet = { pulse: false, mask: "" };

// Feather both light pools so the blur and tint fade together, even where they overlap.
function spotlightMask(target: HTMLElement, hint: HTMLElement | null) {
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

function useIdleAttention(
  target: HTMLElement | null,
  hint: HTMLElement | null,
  busy: boolean,
  position: { x: number; y: number },
) {
  const [attention, setAttention] = useState(quiet);
  useEffect(() => {
    if (!target || busy) return;
    let timer: number;
    let showing = false;
    const unavailable = () =>
      document.hidden ||
      !target.isConnected ||
      target.closest(
        "[hidden], [inert], [data-ending-style], [aria-busy=true], [aria-disabled=true], :disabled",
      );
    const clear = () => {
      window.clearTimeout(timer);
      if (showing) setAttention(quiet);
      showing = false;
    };
    const restart = () => {
      clear();
      if (unavailable()) return;
      timer = window.setTimeout(() => {
        if (unavailable() || !spotlightMask(target, hint)) return;
        showing = true;
        setAttention({ pulse: true, mask: "" });
        timer = window.setTimeout(() => {
          const mask = !unavailable() && spotlightMask(target, hint);
          if (!mask) return clear();
          setAttention({ pulse: true, mask });
        }, 5000);
      }, 5000);
    };

    const events = [
      "pointermove",
      "pointerdown",
      "keydown",
      "input",
      "click",
      "focusin",
      "scroll",
      "wheel",
      "resize",
    ];
    for (const event of events)
      window.addEventListener(event, restart, { capture: true, passive: true });
    window.addEventListener("blur", clear);
    window.addEventListener("focus", restart);
    document.addEventListener("visibilitychange", restart);
    const observer = new MutationObserver(restart);
    observer.observe(target, {
      attributes: true,
      attributeFilter: ["disabled", "aria-disabled", "aria-busy"],
    });
    const resize = new ResizeObserver(restart);
    resize.observe(target);
    if (hint) resize.observe(hint);
    restart();
    return () => {
      clear();
      observer.disconnect();
      resize.disconnect();
      for (const event of events)
        window.removeEventListener(event, restart, true);
      window.removeEventListener("blur", clear);
      window.removeEventListener("focus", restart);
      document.removeEventListener("visibilitychange", restart);
    };
  }, [target, hint, busy, position]);
  return attention;
}

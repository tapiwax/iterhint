import { nextStep, validateGuide, type Guide } from "@iterhint/core";
import {
  usable,
  type Placement,
  openPanel,
  trackPanel,
  resolveTarget,
  spotlightMask,
} from "./shared.js";
import { directory, el, button } from "./menu.js";
export type Control = string | RegExp;
export type Task<S> = Guide<S> & {
  completeOn?: {
    event: string;
    matches: (event: Event, state: S, initial: S) => boolean;
  };
  review?: Record<string, { withoutTarget?: boolean; sensitive?: boolean }>;
  onGuidanceFinished?: () => void;
  recovery?: {
    error?: Control;
    errorText?: string;
    disabledText?: string;
    prerequisites?: readonly { target: string; instruction: string }[];
  };
  controls?: Record<string, Control>;
  visibleWhen?: Control;
  onActivate?: (stepId: string, event: MouseEvent) => void;

  title: string;
  description: string;
  success: string;
  category?: string;
  recommended?: boolean;
  recommendWhen?: (state: S) => boolean;
  revision?: (state: S) => string | number;
  suggestions?: readonly string[];
  available?: (state: S) => boolean;
  confirmation?: (
    stepId: string,
    state: S,
  ) => { label: string; confirm: () => void } | undefined;
};
export type Options<S> = {
  tasks: readonly Task<S>[];
  initial: S;
  root?: HTMLElement;
  trigger?: HTMLElement;
  searchable?: boolean;
  scope?: string;
  busy?: boolean;
  observeAttributes?: readonly string[];
};
export type IterHint<S> = ReturnType<typeof createIterHint<S>>;

/** Call after mounting. Supply immutable snapshots, including changes to permissions. */
export function createIterHint<S>(options: Options<S>) {
  const { root = document.body, trigger } = options;
  let tasks = [...options.tasks];
  if (new Set(tasks.map((t) => t.id)).size !== tasks.length)
    throw Error("Use unique IterHint task IDs");
  tasks.forEach(validateGuide);
  let state = options.initial,
    scope = options.scope,
    busy = options.busy;
  type Run = { task: Task<S>; initial: S; parent?: Run };
  function register(additions: readonly Task<S>[]) {
    if (destroyed) throw Error("Guide has been destroyed");
    const ids = new Set(tasks.map((task) => task.id));
    for (const task of additions) {
      validateGuide(task);
      if (ids.has(task.id)) throw Error("Duplicate task: " + task.id);
      ids.add(task.id);
    }
    const added = new Set(additions);
    tasks.push(...added);
    render();
    let disposed = false;
    return () => {
      if (disposed || destroyed) return;
      disposed = true;
      tasks = tasks.filter((t) => !added.has(t));
      for (let session = run; session; session = session.parent) {
        if (added.has(session.task)) {
          end();
          break;
        }
      }
      render();
    };
  }
  function recommended(task: Task<S>) {
    return task.recommendWhen?.(state) ?? !!task.recommended;
  }
  let recommendations: boolean[] = [];
  function changedRecord(session: Run) {
    const revision = session.task.revision;
    return revision && revision(session.initial) !== revision(state);
  }
  let run: Run | undefined,
    paused = false,
    finished = false,
    destroyed = false;
  let listed: Task<S>[] = [];
  let menu: ReturnType<typeof directory<S>> | undefined,
    summary = false;

  let scan: Map<Control, HTMLElement[]> | undefined;
  let activeSurface: HTMLElement | undefined;
  function surface() {
    return activeSurface ?? findSurface();
  }
  function findSurface() {
    return (
      Array.from(
        root.querySelectorAll<HTMLElement>(
          "dialog[open],[role=dialog],[role=alertdialog]",
        ),
      )
        .reverse()
        .find((el) => !el.closest(".ih-panel,.ih-prompt") && usable(el)) ?? root
    );
  }
  function candidates(selector: Control) {
    const cached = scan?.get(selector);
    if (cached) return cached;
    const nodes = surface().querySelectorAll<HTMLElement>(
      typeof selector === "string"
        ? selector
        : "button,a[href],input,select,textarea,summary,label,[role=button],[role=tab],[role=menuitem],[role=option]",
    );
    const found = Array.from(nodes).filter(
      (el) =>
        !el.closest(".ih-panel,.ih-prompt") &&
        el !== trigger &&
        (typeof selector === "string" ||
          [el.getAttribute("aria-label"), el.title, el.textContent].some(
            (label) => {
              selector.lastIndex = 0;
              return label && selector.test(label.trim().replace(/\s+/g, " "));
            },
          )),
    );
    scan?.set(selector, found);
    return found;
  }
  const allowed = (task: Task<S>) => task.available?.(state) ?? true;
  const available = () =>
    tasks.filter(
      (t) =>
        allowed(t) &&
        (!t.visibleWhen || candidates(t.visibleWhen).some(usable)),
    );

  function close() {
    menu?.close();
    menu = undefined;
  }
  let stopListening: (() => void) | undefined;
  function finishTask() {
    stopListening?.();
    finished = true;
    clear();
    show(true);
  }
  function watchResult(session: Run) {
    stopListening?.();
    const signal = session.task.completeOn;
    if (!signal) return;
    const receive = (event: Event) => {
      if (
        run === session &&
        !finished &&
        allowed(session.task) &&
        signal.matches(event, state, session.initial)
      )
        finishTask();
    };
    document.addEventListener(signal.event, receive);
    stopListening = () => document.removeEventListener(signal.event, receive);
  }
  function end() {
    stopListening?.();
    close();
    run = undefined;
    paused = false;
    finished = false;
    clear();
  }
  function resumeParent() {
    const parent = run?.parent;
    if (!parent || !available().includes(parent.task)) return false;
    close();
    run = parent;
    watchResult(run);
    paused = finished = false;
    render();
    return true;
  }
  function start(id: string, nested = false) {
    if (destroyed) return false;
    const task = available().find((t) => t.id === id);
    if (!task || (nested && (!run || finished))) return false;
    if (nested)
      for (let prev = run; prev; prev = prev.parent)
        if (prev.task === task) return false;
    close();
    run = { task, initial: state, parent: nested ? run : undefined };
    watchResult(run);
    paused = finished = false;
    render();
    return true;
  }
  function show(done = false) {
    if (destroyed) return;
    const restore = menu?.snapshot();
    close();
    const choices = available();
    listed = choices;
    recommendations = choices.map(recommended);
    if (!choices.length && !done) return;
    const task = run?.task;
    const rows = done
      ? [...new Set(task?.suggestions)].flatMap((id) =>
          choices.filter((t) => t.id === id),
        )
      : choices;
    summary = done;
    resetIdle();
    menu = directory(
      done ? task!.success : "Guide me",
      rows.map((t) => ({ ...t, recommended: recommended(t) })),
      (id) => start(id),
      done ? end : close,
      done,
      options.searchable,
      done && run?.parent && choices.includes(run.parent.task)
        ? resumeParent
        : undefined,
      restore,
    );
  }
  const open = () => show(finished);
  const oldHidden = trigger?.hidden;
  trigger?.addEventListener("click", open);
  const panel = el("div", "ih-prompt"),
    step = el("div", "ih-step"),
    message = el("div", "ih-message"),
    controls = el("div", "ih-controls");
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "Guide instructions");
  message.setAttribute("role", "status");
  message.setAttribute("aria-atomic", "true");
  function toggle() {
    if (run && !finished) {
      paused = !paused;
      render();
    }
  }
  const pause = button("Pause", toggle);
  const back = button("Return", resumeParent);
  const confirm = button("Confirm", () => {
    if (!busy) action?.confirm();
  });
  controls.append(pause, button("End guide", end));
  panel.append(step, message, confirm, back, controls);
  const cursor = el("div", "ih-cursor"),
    spot = el("div");
  cursor.setAttribute("aria-hidden", "true");
  spot.dataset.iterhintSpotlight = "";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "ih-pointer");
  svg.setAttribute("viewBox", "0 0 28 28");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", "M2 2L23 11L14 14L11 23Z");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "2");
  svg.append(path);
  cursor.append(el("span", "ih-pulse"), svg);
  let last: Placement = { current: null };
  let target: HTMLElement | undefined,
    action: { label: string; confirm: () => void } | undefined;
  let untrack: (() => void) | undefined, hide: (() => void) | undefined;
  let timer: number,
    frame = 0;
  function resetIdle() {
    clearTimeout(timer);
    spot.remove();
    delete cursor.dataset.iterhintIdle;
    if (
      !target ||
      busy ||
      paused ||
      document.hidden ||
      menu ||
      target.closest("[aria-busy=true],:disabled,[aria-disabled=true]")
    )
      return;
    timer = window.setTimeout(() => {
      if (menu || document.hidden || !target || !spotlightMask(target, panel))
        return;
      cursor.dataset.iterhintIdle = "true";
      timer = window.setTimeout(() => {
        const mask = !menu && target && spotlightMask(target, panel);
        if (mask) {
          spot.style.mask = mask;
          cursor.before(spot);
        }
      }, 5000);
    }, 5000);
  }
  function position() {
    frame = 0;
    if (!target?.isConnected) return;
    const rect = target.getBoundingClientRect();
    if (rect.width && rect.height)
      cursor.style.transform =
        "translate3d(" +
        Math.max(0, Math.min(innerWidth - 28, rect.right - 10)) +
        "px," +
        Math.max(0, Math.min(innerHeight - 28, rect.bottom - 7)) +
        "px,0)";
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(position);
  }
  const resize = new ResizeObserver(schedule);
  let pending = 0;
  const observer = new MutationObserver((records) => {
    if (pending || (!run && !tasks.some((t) => t.visibleWhen))) return;
    if (
      records.some(
        ({ target: node }) =>
          !panel.contains(node) &&
          !cursor.contains(node) &&
          node !== spot &&
          node !== trigger,
      )
    ) {
      pending = requestAnimationFrame(render);
    }
  });
  const lifetime = new AbortController();
  for (const event of [
    "pointermove",
    "pointerdown",
    "keydown",
    "input",
    "focusin",
    "scroll",
    "resize",
    "visibilitychange",
    "transitionend",
  ]) {
    window.addEventListener(
      event,
      () => {
        if (!run || finished) return;
        resetIdle();
        if (
          event === "scroll" ||
          event === "resize" ||
          event === "transitionend"
        )
          schedule();
      },
      { capture: true, passive: true, signal: lifetime.signal },
    );
  }
  let activation: string | undefined;
  root.addEventListener(
    "click",
    (event) => {
      if (
        !run ||
        paused ||
        finished ||
        busy ||
        !activation ||
        !target ||
        !event.composedPath().includes(target) ||
        event.composedPath().includes(panel)
      )
        return;
      run.task.onActivate?.(activation, event);
    },
    { capture: true, signal: lifetime.signal },
  );
  function clear() {
    resize.disconnect();
    cancelAnimationFrame(frame);
    frame = 0;
    untrack?.();
    hide?.();
    untrack = hide = undefined;
    target?.removeAttribute("data-iterhint-target");
    target = undefined;
    resetIdle();
    panel.remove();
    cursor.remove();
    last.current = null;
  }
  function render() {
    if (destroyed) return;
    cancelAnimationFrame(pending);
    pending = 0;
    scan = new Map();
    try {
      if (run || tasks.some((t) => t.visibleWhen))
        activeSurface = findSurface();
      refresh();
    } finally {
      scan = undefined;
      activeSurface = undefined;
    }
  }
  function refresh() {
    if (destroyed) return;
    if (menu) {
      const next = available();
      if (
        next.length !== listed.length ||
        next.some(
          (t, i) => listed[i] !== t || recommendations[i] !== recommended(t),
        )
      )
        show(summary);
    }
    if (trigger) {
      const hidden = available().length === 0;
      if (trigger.hidden !== hidden) trigger.hidden = hidden;
    }
    if (!run) return;
    for (
      let session: Run | undefined = run;
      session;
      session = session.parent
    ) {
      if (!allowed(session.task)) return end();
      if (changedRecord(session)) {
        close();
        run = { task: session.task, initial: state };
        paused = finished = false;
        watchResult(run);
        break;
      }
    }
    const { task, initial, parent } = run;
    if (finished) return;
    const progress = nextStep(task, state, initial);
    if (progress.status === "done") {
      finishTask();
      return;
    }
    const active = progress.status === "active" ? progress : undefined;
    const current = active?.step;
    const review = current ? task.review?.[current.id] : undefined;
    const bound = Array.from(
      surface().querySelectorAll<HTMLElement>("[data-iterhint]"),
    );
    const lookup = (id: string) => {
      const selector = task.controls?.[id];
      return selector
        ? candidates(selector)
        : bound.filter((el) => el.dataset.iterhint === id);
    };
    const primary = current ? lookup(current.target) : [];
    const alternate = current?.fallback ? lookup(current.fallback.target) : [];
    const nodes = [...primary, ...alternate];
    const result =
      current && !paused && !review?.withoutTarget
        ? resolveTarget(nodes, current.target, current.fallback?.target, (n) =>
            primary.includes(n) ? current.target : current.fallback?.target,
          )
        : undefined;
    let next = result?.target;
    let recoveryText: string | undefined;
    const recovery = task.recovery;
    if (!paused && !busy && recovery && !review?.withoutTarget) {
      const error =
        recovery.error &&
        candidates(recovery.error).find(
          (el) => usable(el) && !!el.textContent?.trim(),
        );
      if (error) {
        next = error;
        recoveryText =
          recovery.errorText ??
          "Check the message and correct the issue before continuing.";
      } else if (current && !next) {
        const blocked = primary.find(
          (el) =>
            el.matches(":disabled,[aria-disabled=true]") &&
            !el.closest("[hidden],[inert],[aria-hidden=true],[data-closed]") &&
            el.getClientRects().length &&
            getComputedStyle(el).visibility === "visible",
        );
        if (blocked) {
          next = blocked;
          recoveryText =
            recovery.disabledText ??
            "Complete the required fields to enable this action.";
        } else {
          for (const prerequisite of recovery.prerequisites ?? []) {
            next = lookup(prerequisite.target).find(usable);
            if (next) {
              recoveryText = prerequisite.instruction;
              break;
            }
          }
          if (!next)
            recoveryText =
              "Waiting for this control. Reopen the previous screen to continue.";
        }
      }
    }
    activation =
      review?.sensitive ||
      review?.withoutTarget ||
      recoveryText ||
      result?.alternative ||
      result?.prerequisite
        ? undefined
        : current?.id;
    const host =
      (paused ? panel.parentElement : null) ??
      next?.closest<HTMLElement>(
        "dialog[open],[role=dialog],[role=alertdialog]",
      ) ??
      (surface().matches("dialog[open],[role=dialog],[role=alertdialog]")
        ? surface()
        : document.body);
    const moved = target !== next || panel.parentElement !== host;
    if (moved) {
      untrack?.();
      resize.disconnect();
      target?.removeAttribute("data-iterhint-target");
      target = next;
      if (target) {
        target.dataset.iterhintTarget = "";
        target.scrollIntoView({ block: "nearest", inline: "nearest" });
        resize.observe(target);
      }
      if (panel.parentElement !== host) {
        hide?.();
        host.append(cursor, panel);
        if (typeof panel.showPopover === "function")
          panel.setAttribute("popover", "manual");
        hide = openPanel(panel);
      }
      resetIdle();
    }
    cursor.dataset.iterhintCursor = target ? "tracking" : "waiting";
    const set = (node: HTMLElement, text: string) => {
      if (node.textContent !== text) node.textContent = text;
    };
    set(pause, paused ? "Resume" : "Pause");
    set(
      step,
      active ? "Step " + active.number + " of " + active.total : task.title,
    );
    set(
      message,
      paused
        ? "Guide paused"
        : (recoveryText ??
            result?.prerequisite ??
            (result?.alternative && target
              ? current?.fallback?.instruction
              : undefined) ??
            current?.instruction ??
            "Waiting for confirmation…"),
    );
    action = undefined;
    if (
      !paused &&
      current &&
      !recoveryText &&
      !result?.alternative &&
      !result?.prerequisite &&
      (target || review?.withoutTarget)
    ) {
      if (review?.sensitive) {
        set(
          message,
          current.instruction +
            " Finishing the guide leaves the decision to you.",
        );
        action = {
          label: "Finish guide",
          confirm: () => {
            if (!resumeParent()) end();
            task.onGuidanceFinished?.();
          },
        };
      } else action = task.confirmation?.(current.id, state);
    }
    confirm.hidden = !action;
    confirm.disabled = !!busy;
    if (action) set(confirm, action.label);
    back.hidden = !parent || !available().includes(parent.task) || paused;
    if (parent) set(back, "Return to " + parent.task.title);
    if (moved) {
      position();
      untrack = trackPanel(panel, target ?? null, !paused, last);
    }
  }
  observer.observe(root, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [
      ...(options.observeAttributes ?? []),
      "id",
      "role",
      "style",
      "hidden",
      "class",
      "disabled",
      "aria-disabled",
      "aria-expanded",
      "aria-controls",
      "aria-hidden",
      "inert",
      "data-iterhint",
      "data-closed",
      "data-state",
      "data-ending-style",
      "open",
      "aria-label",
      "title",
      "aria-invalid",
      "aria-selected",
      "aria-busy",
    ],
  });
  render();
  return {
    open,
    register,
    start: (id: string) => start(id),
    startNested: (id: string) => start(id, true),
    resumeParent,
    end,
    pauseOrResume: toggle,
    update(snapshot: S, context: { busy?: boolean; scope?: string } = {}) {
      if (destroyed) return;
      state = snapshot;
      if ("scope" in context && context.scope !== scope) {
        scope = context.scope;
        end();
      }
      const changed = busy !== context.busy && "busy" in context;
      if (changed) busy = context.busy;
      render();
      if (changed) resetIdle();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(pending);
      observer.disconnect();
      lifetime.abort();
      trigger?.removeEventListener("click", open);
      end();
      if (trigger) trigger.hidden = !!oldHidden;
    },
  };
}

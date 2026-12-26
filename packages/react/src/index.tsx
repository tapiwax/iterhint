"use client";
import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useResolvedTarget } from "./use-resolved-target.js";
import { nextStep, validateGuide } from "@iterhint/core";
import { GuideHint, GuideMenu, useTaskGuide, type GuideOption } from "./ui.js";
export * from "./ui.js";
export type { Guide, Step, Progress } from "@iterhint/core";

import type { Task as BrowserTask } from "@iterhint/dom";
export type Task<S> = Omit<
  BrowserTask<S>,
  | "controls"
  | "completeOn"
  | "onActivate"
  | "visibleWhen"
  | "review"
  | "recovery"
  | "revision"
  | "onGuidanceFinished"
> & {
  initialFocus?: GuideOption["initialFocus"];
};

type Options = {
  searchable?: boolean;
  autoPortal?: boolean;
  resolveTargets?: boolean;
  busy?: boolean;
  scope?: string;
  waiting?: string;
};

/** Render menu and cursor once. Render hint inside the current focus scope. */
export function useIterHint<S>(
  tasks: readonly Task<S>[],
  snapshot: S,
  options: Options = {},
) {
  if (new Set(tasks.map((t) => t.id)).size !== tasks.length)
    throw new Error("Use unique IterHint task IDs");
  type Run = { id: string; scope?: string; initial: S; parent?: Run };
  const [run, setRun] = useState<Run>();
  const available = tasks.filter((t) => t.available?.(snapshot) ?? true);
  const current =
    run && run.scope === options.scope
      ? available.find((t) => t.id === run.id)
      : undefined;
  const progress =
    current && run ? nextStep(current, snapshot, run.initial) : undefined;
  const waiting = progress?.status === "waiting";
  const guide = useTaskGuide({ busy: options.busy || waiting });
  const key =
    guide.active && progress?.status === "active"
      ? progress.step.target
      : undefined;
  const activeStep = progress?.status === "active" ? progress.step : undefined;
  const fallback = activeStep?.fallback;
  const resolve = options.resolveTargets || !!fallback;
  const resolved = useResolvedTarget(
    resolve ? key : undefined,
    fallback?.target,
    guide.point(!!key && resolve).ref,
  );
  const { state, end, complete } = guide;
  useLayoutEffect(() => {
    if (state === "idle") {
      if (run) setRun(undefined);
      return;
    }
    if (!current) end();
    else if (progress?.status === "done" && state !== "done") complete();
  }, [current, state, end, complete, progress?.status, run]);

  function begin(task: Task<S>, parent?: Run) {
    validateGuide(task);
    setRun({ id: task.id, initial: snapshot, scope: options.scope, parent });
    guide.start();
  }
  function startNested(id: string) {
    const child = available.find((t) => t.id === id);
    if (!current || !child || !guide.running) return false;
    for (let p = run; p; p = p.parent) if (p.id === id) return false;
    begin(child, run);
    return true;
  }
  const parent = run?.parent;
  const previous =
    current && parent ? available.find((t) => t.id === parent.id) : undefined;
  function resumeParent() {
    if (!previous || !parent) return;
    setRun(parent);
    guide.start();
  }
  const back = previous
    ? {
        title: "Return to " + previous.title,
        description: "Continue the previous guide.",
        start: resumeParent,
      }
    : undefined;
  const choices = available.map((task) => ({
    id: task.id,
    title: task.title,
    category: task.category,
    recommended: task.recommendWhen?.(snapshot) ?? task.recommended,
    description: task.description,
    stepCount: task.steps.length,
    initialFocus: task.initialFocus,
    start: () => begin(task),
  }));
  const completion =
    current && state === "done"
      ? {
          message: current.success,
          dismiss: end,
          suggestions: back
            ? [back]
            : [...new Set(current.suggestions ?? [])].flatMap((id) =>
                choices.filter((t) => t.id === id),
              ),
        }
      : undefined;
  const step = progress?.status === "active" ? progress : undefined;
  const count = current?.steps.length ?? 0;
  const host =
    options.autoPortal && guide.targetElement?.isConnected
      ? guide.targetElement.closest(
          '[role="dialog"],[role="alertdialog"],dialog[open]',
        )
      : null;
  const confirmation =
    step &&
    !resolved.result?.alternative &&
    !resolved.result?.prerequisite &&
    guide.targetElement
      ? current?.confirmation?.(step.step.id, snapshot)
      : undefined;
  const hint =
    current && guide.running && progress?.status !== "done" ? (
      <GuideHint guide={guide} step={step?.number ?? count} total={count}>
        {resolved.result?.prerequisite ??
          (resolved.result?.alternative ? fallback?.instruction : undefined) ??
          step?.step.instruction ??
          options.waiting ??
          "Waiting for confirmation…"}
        {confirmation && (
          <button
            type="button"
            disabled={options.busy}
            onClick={confirmation.confirm}
          >
            {confirmation.label}
          </button>
        )}
        {back && (
          <button type="button" onClick={resumeParent}>
            {back.title}
          </button>
        )}
      </GuideHint>
    ) : null;
  return {
    state,
    end,
    pauseOrResume: guide.toggle,
    taskId: state === "idle" ? undefined : current?.id,
    target: (id: string) =>
      resolve ? resolved.bind(id) : guide.point(id === key),
    menu: (
      <GuideMenu
        searchable={options.searchable}
        tasks={choices}
        completion={completion}
      />
    ),
    cursor: current ? guide.cursor : null,
    hint: host && hint ? createPortal(hint, host) : hint,
    startNested,
    resumeParent,
    parentId: previous?.id,
  };
}

/** Mount above routing. Call show only on a confirmed host result. */
export function useWorkspaceCompletion(scope: string) {
  const [notice, setNotice] = useState<{ scope: string; message: string }>();
  const active = notice?.scope === scope ? notice : undefined;
  useLayoutEffect(() => {
    if (notice && !active) setNotice(undefined);
  }, [notice, active]);
  return {
    show: (message: string) => setNotice({ scope, message }),
    dialog: active ? (
      <GuideMenu
        nested
        tasks={[]}
        completion={{
          message: active.message,
          suggestions: [],
          dismiss: () => setNotice(undefined),
        }}
      />
    ) : null,
  };
}

import {
  createIterHint,
  type Options as BrowserOptions,
  type IterHint,
} from "@iterhint/dom";
import { useRef } from "react";
/** DOM integration for existing markup. Keep task definitions stable across renders. */
export function useBrowserGuide<S>(options: BrowserOptions<S>) {
  const guide = useRef<IterHint<S> | null>(null);
  useLayoutEffect(() => {
    const instance = createIterHint(options);
    guide.current = instance;
    return () => {
      instance.destroy();
      guide.current = null;
    };
  }, [options.tasks, options.root, options.trigger, options.searchable]);
  useLayoutEffect(() =>
    guide.current?.update(options.initial, {
      busy: options.busy,
      scope: options.scope,
    }),
  );
  return guide;
}

"use client";
import { useLayoutEffect, useState } from "react";
import { useResolvedTarget } from "./use-resolved-target.js";
import { nextStep, validateGuide, type Guide } from "@iterhint/core";
import { GuideHint, GuideMenu, useTaskGuide, type GuideOption } from "./ui.js";
export * from "./ui.js";
export type { Guide, Step, Progress } from "@iterhint/core";

export type Task<S> = Guide<S> & {
  title: string;
  category?: string;
  recommended?: boolean;
  description: string;
  success: string;
  suggestions?: readonly string[];
  available?: (snapshot: S) => boolean;
  initialFocus?: GuideOption["initialFocus"];
};

type Options = {
  searchable?: boolean;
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
  const [run, setRun] = useState<{ id: string; scope?: string; initial: S }>();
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
    if (state === "idle") return;
    if (!current) end();
    else if (progress?.status === "done" && state !== "done") complete();
  }, [current, state, end, complete, progress?.status]);

  const choices = available.map((task) => ({
    id: task.id,
    title: task.title,
    category: task.category,
    recommended: task.recommended,
    description: task.description,
    stepCount: task.steps.length,
    initialFocus: task.initialFocus,
    start: () => {
      validateGuide(task);
      setRun({ id: task.id, initial: snapshot, scope: options.scope });
      guide.start();
    },
  }));
  const completion =
    current && state === "done"
      ? {
          message: current.success,
          dismiss: end,
          suggestions: [...new Set(current.suggestions ?? [])].flatMap((id) =>
            choices.filter((t) => t.id === id),
          ),
        }
      : undefined;
  const step = progress?.status === "active" ? progress : undefined;
  const count = current?.steps.length ?? 0;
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
    hint:
      current && guide.running && progress?.status !== "done" ? (
        <GuideHint guide={guide} step={step?.number ?? count} total={count}>
          {resolved.result?.prerequisite ??
            (resolved.result?.alternative
              ? fallback?.instruction
              : undefined) ??
            step?.step.instruction ??
            options.waiting ??
            "Waiting for confirmation…"}
        </GuideHint>
      ) : null,
  };
}

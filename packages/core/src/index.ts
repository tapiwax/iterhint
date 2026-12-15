/** The host owns validation, permissions, and the result of every real action. */
export type Step<S> = {
  readonly id: string;
  readonly target: string;
  readonly fallback?: { readonly target: string; readonly instruction: string };
  readonly instruction: string;
  readonly satisfied: (snapshot: S) => boolean;
};

export type Guide<S> = {
  readonly id: string;
  readonly steps: readonly Step<S>[];
  readonly succeeded: (snapshot: S, initial: S) => boolean;
};

export type Progress<S> =
  | { status: "idle" | "paused" | "done" | "waiting" }
  | { status: "active"; step: Step<S>; number: number; total: number };

/** Create one controller per host context. Retain the returned session in async handlers. */
export function createController<S>() {
  type Run = {
    guide: Guide<S>;
    initial: S;
    snapshot: S;
    paused: boolean;
    done: boolean;
  };
  let current: Run | undefined;
  return {
    start(guide: Guide<S>, initial: S) {
      validateGuide(guide);
      const run: Run = {
        guide,
        initial,
        snapshot: initial,
        paused: false,
        done: guide.succeeded(initial, initial),
      };
      current = run;
      return {
        observe(snapshot: S) {
          if (current !== run || run.done) return;
          run.snapshot = snapshot;
          run.done = guide.succeeded(snapshot, initial);
        },
        pause() {
          if (current === run && !run.done) run.paused = true;
        },
        resume() {
          if (current === run) run.paused = false;
        },
        end() {
          if (current === run) current = undefined;
        },
      };
    },
    read(): Progress<S> {
      if (!current) return { status: "idle" };
      const { guide, snapshot, paused, done } = current;
      if (done) return { status: "done" };
      if (paused) return { status: "paused" };
      return nextStep(guide, snapshot, current.initial);
    },
  };
}

export function validateGuide<S>(guide: Guide<S>): void {
  if (!guide.id.trim() || !guide.steps.length)
    throw new Error("Each guide needs an ID and at least one step");
  const ids = new Set<string>();
  for (const step of guide.steps) {
    if (
      !step.id.trim() ||
      ids.has(step.id) ||
      !step.target.trim() ||
      !step.instruction.trim()
    ) {
      throw new Error(`Invalid or duplicate step in ${guide.id}: ${step.id}`);
    }
    ids.add(step.id);
  }
}

/** Resolve the next unmet action after checking success. */
export function nextStep<S>(
  guide: Guide<S>,
  snapshot: S,
  initial: S = snapshot,
): Progress<S> {
  if (guide.succeeded(snapshot, initial)) return { status: "done" };
  const index = guide.steps.findIndex((step) => !step.satisfied(snapshot));
  const step = guide.steps[index];
  return step
    ? { status: "active", step, number: index + 1, total: guide.steps.length }
    : { status: "waiting" };
}

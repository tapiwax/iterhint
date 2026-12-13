/** The host owns validation, permissions, and the result of every real action. */
export type Step<S> = {
  readonly id: string
  readonly target: string
  readonly instruction: string
  readonly satisfied: (snapshot: S) => boolean
}

export type Guide<S> = {
  readonly id: string
  readonly steps: readonly Step<S>[]
  readonly succeeded: (snapshot: S) => boolean
}

export type Progress<S> =
  | { status: 'idle' | 'paused' | 'done' | 'waiting' }
  | { status: 'active'; step: Step<S>; number: number; total: number }

/** Create one controller per host context. Retain the returned session in async handlers. */
export function createController<S>() {
  type Run = { guide: Guide<S>; snapshot: S; paused: boolean; done: boolean }
  let current: Run | undefined
  return {
    start(guide: Guide<S>, initial: S) {
      if (!guide.steps.length || new Set(guide.steps.map(step => step.id)).size !== guide.steps.length) {
        throw new Error('Provide at least one step and unique step IDs')
      }
      const run: Run = { guide, snapshot: initial, paused: false, done: guide.succeeded(initial) }
      current = run
      return {
        observe(snapshot: S) {
          if (current !== run || run.done) return
          run.snapshot = snapshot
          run.done = guide.succeeded(snapshot)
        },
        pause() { if (current === run && !run.done) run.paused = true },
        resume() { if (current === run) run.paused = false },
        end() { if (current === run) current = undefined },
      }
    },
    read(): Progress<S> {
      if (!current) return { status: 'idle' }
      const { guide, snapshot, paused, done } = current
      if (done) return { status: 'done' }
      if (paused) return { status: 'paused' }
      const index = guide.steps.findIndex(step => !step.satisfied(snapshot))
      const step = guide.steps[index]
      return step
        ? { status: 'active', step, number: index + 1, total: guide.steps.length }
        : { status: 'waiting' }
    },
  }
}

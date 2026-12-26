import { createIterHint, type Options, type IterHint } from "@iterhint/dom";
export type { Task, Options, IterHint } from "@iterhint/dom";

export function iterHint<S>(
  trigger: HTMLElement,
  options: Omit<Options<S>, "trigger"> & {
    onMount?: (guide: IterHint<S>) => void;
  },
) {
  const instance = createIterHint({ ...options, trigger });
  options.onMount?.(instance);
  return {
    update(o: Omit<Options<S>, "trigger">) {
      instance.update(o.initial, { scope: o.scope, busy: o.busy });
    },
    destroy: instance.destroy,
  };
}

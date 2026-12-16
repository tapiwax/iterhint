import { createIterHint, type Options, type IterHint } from "@iterhint/dom";
export type { Task, Options, IterHint } from "@iterhint/dom";

import {
  afterRenderEffect,
  DestroyRef,
  inject,
  untracked,
} from "@angular/core";
export function injectIterHint<S>(options: () => Options<S>) {
  let instance: IterHint<S> | undefined;
  afterRenderEffect(() => {
    const o = options();
    untracked(() => {
      if (instance)
        instance.update(o.initial, { scope: o.scope, busy: o.busy });
      else instance = createIterHint(o);
    });
  });
  inject(DestroyRef).onDestroy(() => {
    instance?.destroy();
    instance = undefined;
  });
  return () => instance;
}

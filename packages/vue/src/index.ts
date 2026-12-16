import { createIterHint, type Options, type IterHint } from "@iterhint/dom";
export type { Task, Options, IterHint } from "@iterhint/dom";

import { onMounted, onBeforeUnmount, shallowRef, watch } from "vue";
export function useIterHint<S>(options: () => Options<S>) {
  const instance = shallowRef<IterHint<S>>();
  let stop: (() => void) | undefined;
  onMounted(() => {
    instance.value = createIterHint(options());
    stop = watch(
      options,
      (o) =>
        instance.value?.update(o.initial, { scope: o.scope, busy: o.busy }),
      { flush: "post" },
    );
  });
  onBeforeUnmount(() => {
    stop?.();
    instance.value?.destroy();
    instance.value = undefined;
  });
  return instance;
}

import assert from "node:assert/strict";
import { test } from "node:test";
import { createController, type Guide, nextStep } from "../src/index.ts";

type State = { revision: number; optional: boolean; checked: boolean };
const task: Guide<State> = {
  id: "review",
  steps: [
    {
      id: "check",
      target: "check",
      instruction: "Review the details",
      satisfied: (s) => s.optional || s.checked,
    },
  ],
  succeeded: (now, initial) => now.revision > initial.revision,
};
const initial = { revision: 4, optional: false, checked: false };

test("branches from host state without treating skipped steps as success", () => {
  assert.equal(nextStep(task, initial).status, "active");
  assert.equal(
    nextStep(task, { ...initial, optional: true }).status,
    "waiting",
  );
  const controller = createController<State>();
  const run = controller.start(task, initial);
  run.observe({ ...initial, checked: true });
  assert.equal(controller.read().status, "waiting");
  run.observe({ ...initial, revision: 5 });
  assert.equal(controller.read().status, "done");
});

test("invalid definitions cannot replace a running guide", () => {
  const controller = createController<State>();
  controller.start(task, initial);
  for (const steps of [
    [],
    [...task.steps, ...task.steps],
    [{ ...task.steps[0]!, target: " " }],
  ]) {
    assert.throws(() => controller.start({ ...task, steps }, initial));
    assert.equal(controller.read().status, "active");
  }
});

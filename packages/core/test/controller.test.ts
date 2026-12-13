import { test } from "node:test";
import assert from "node:assert/strict";
import { createController, type Guide } from "../src/index.ts";

type Form = {
  open?: boolean;
  valid?: boolean;
  saving?: boolean;
  saved?: boolean;
};
const guide: Guide<Form> = {
  id: "create",
  steps: [
    {
      id: "open",
      target: "add",
      instruction: "Open the form",
      satisfied: (s) => !!s.open,
    },
    {
      id: "name",
      target: "name",
      instruction: "Enter a name",
      satisfied: (s) => !!s.valid,
    },
    {
      id: "save",
      target: "save",
      instruction: "Save the item",
      satisfied: (s) => !!s.saving,
    },
  ],
  succeeded: (s) => !!s.saved,
};

test("skips satisfied steps and follows validation and cancellation back", () => {
  const controller = createController<Form>();
  const run = controller.start(guide, { open: true, valid: true });
  function step() {
    const progress = controller.read();
    return progress.status === "active" && progress.step.id;
  }
  assert.equal(step(), "save");
  run.observe({ open: true });
  assert.equal(step(), "name");
  run.observe({});
  assert.equal(step(), "open");
});

test("waits for confirmation, permits retry, and preserves success after form reset", () => {
  const controller = createController<Form>();
  const ready = { open: true, valid: true };
  const run = controller.start(guide, ready);
  run.observe({ ...ready, saving: true });
  assert.equal(controller.read().status, "waiting");
  run.observe(ready);
  assert.equal(controller.read().status, "active");
  run.observe({ saved: true });
  run.observe({});
  assert.equal(controller.read().status, "done");
});

test("pause retains updates and a superseded session cannot complete or end its replacement", () => {
  const controller = createController<Form>();
  const old = controller.start(guide, {});
  const run = controller.start(guide, {});
  run.pause();
  run.observe({ open: true });
  old.observe({ saved: true });
  old.end();
  assert.equal(controller.read().status, "paused");
  run.resume();
  const progress = controller.read();
  assert.ok(progress.status === "active" && progress.number === 2);
  run.end();
  run.observe({ saved: true });
  assert.equal(controller.read().status, "idle");
});

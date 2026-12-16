# @iterhint/dom

A browser renderer for IterHint. The only runtime dependency is @iterhint/core.
Use a browser with HTMLDialogElement and ResizeObserver. Mount after the host renders.

```html
<button id="guide">Guide me</button>
<button data-iterhint="save">Save</button>
```

```js
import { createIterHint } from "@iterhint/dom"
import "@iterhint/dom/styles.css"

const tasks = [{
  id: "save",
  title: "Save a draft",
  description: "Keep a copy for later.",
  steps: [{
    id: "save",
    target: "save",
    instruction: "Choose Save.",
    satisfied: state => state.pending
  }],
  succeeded: (state, initial) => state.revision > initial.revision,
  success: "Draft saved."
}]

const guide = createIterHint({
  tasks, trigger: document.querySelector("#guide"),
  initial: { pending: false, revision: 0 }
})

// Call this from your existing state subscription.
function onChange({pending, revision}) {
  guide.update({pending, revision}, {busy: pending})
}

// On unmount, unsubscribe and call guide.destroy().
```

Use immutable snapshots. Increment revision only after a confirmed save for this draft.
Mark the relevant controls with data-iterhint matching each target. Scope discovery with root
(default document.body). Keep the trigger, root and task definitions stable for the instance.
Pass scope in options and updates to reset when the user or workspace changes.

Use open(), start(id), startNested(id), resumeParent(), pauseOrResume(), end() and destroy().
Pass searchable to override automatic search above eight tasks. Task options include category,
recommended, available, suggestions, and confirmation. A step can declare fallback with target
and instruction. A hidden panel can be opened by a visible aria-controls trigger with
aria-expanded="false". Mount one active guide per document. Shadow roots and iframes are
outside the supported scope.

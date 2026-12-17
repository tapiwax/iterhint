# @iterhint/react

Add contextual task guides to React with a virtual cursor, keyboard navigation, adaptive hints and an inactivity spotlight. No AI service required.

`npm install @iterhint/react` or `bun add @iterhint/react`

## Minimal React example

```tsx
import { useState } from "react"
import { useIterHint, type Task } from "@iterhint/react"
import "@iterhint/react/styles.css"

const tasks: Task<{ expanded: boolean }>[] = [{
  id: "details",
  title: "View details",
  description: "Open the details panel.",
  steps: [{
    id: "show", target: "details", instruction: "Click Show details.",
    satisfied: s => s.expanded,
  }],
  succeeded: s => s.expanded,
  success: "Details opened.",
}]

export function Details() {
  const [expanded, setExpanded] = useState(false)
  const guide = useIterHint(tasks, { expanded })
  return <>
    {guide.menu}
    <button {...guide.target("details")} onClick={() => setExpanded(!expanded)}>{expanded ? "Hide details" : "Show details"}</button>
    {expanded && <p>Details are visible.</p>}
    {guide.cursor}
    {guide.hint}
  </>
}
```

## Integration rules

- Provide a stable unique task ID, ordered steps and immutable state. The first unsatisfied step wins. If all steps are satisfied before success, the guide waits for confirmation. Invalidated fields return attention to the relevant step.
- `succeeded(now, initial)` must describe the current run. Distinguish new confirmation from old success and ignore late responses from other requests. The application owns request cancellation, business rules, authorisation and all side effects. Use `available` for access, not a transient step condition. Losing access ends the task.
- Pass `{ scope, busy, waiting }` as the third hook argument. Change scope with the user or workspace. Busy suppresses idle effects. Waiting is the optional pending message. Use `end()` to cancel on route changes when the owner stays mounted.
- Register the actual element with `target(id)`. Preserve any pre-existing ref. Render the hint inside the active focus boundary and the cursor once in the persistent owner. A temporarily missing target leaves guidance available and hides the cursor until the element returns. Use unique IDs for dynamic rows. Host CSS can reveal hidden actions using `:has([data-iterhint-target])`.
- For custom branching, use `useTaskGuide` directly. Its `start`, `point`, `toggle`, `complete` and `end` methods drive the lower-level components. Mount a single guide at a time. Use `GuideSlot.Provider` with a header element to portal the trigger. Set `nested` on a secondary completion menu to suppress its trigger.
- For a different renderer, create a core controller, retain the session returned by `start(guide, initial)`, then call `observe(snapshot)` and `read()` after each change. The controller ignores superseded sessions and latches success. It does not subscribe to application events.

## Interaction and theming

The picker and completion dialog open at the bottom centre. Navigate with arrows, J/K, Home or End. Enter and Space activate, Tab moves to other controls, Escape dismisses. Pause, Resume and End guide remain available in the instruction prompt.

The ghost cursor stays mounted across target changes. After five seconds idle it pulses. From ten to fifteen seconds the feathered spotlight fades in. Input resets it. Reduced motion disables travel animations and forced colours disable the dimming layer.

Set `--ih-accent`, `--ih-surface`, `--ih-ink`, `--ih-muted`, `--ih-line`, `--ih-hover`, `--ih-font` and `--ih-layer` on the document root so portals inherit them. Use a modern browser with the Popover API for clipping-free overlays. Native top-layer dialogs, shadow roots, cross-frame targets and simultaneous guides are outside the tested scope.


[Documentation](https://github.com/tapiwax/iterhint#readme) · [Demo source](https://github.com/tapiwax/iterhint/tree/main/examples/studio) · [MIT licence](https://github.com/tapiwax/iterhint/blob/main/LICENSE)

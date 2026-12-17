<h1><img src="./logo.svg" alt="IterHint" width="280"></h1>

Interactive contextual help for web applications. Users perform real tasks. IterHint observes application state, points to the next control and waits for the host to confirm success. No AI service, telemetry or network request is required by the runtime.

See [guide features](docs/internal-guides.md) for search, fallback targets and nested workflows.

## Try plain JavaScript

Run `npm run demo:dom` from the workspace after `npm ci`. Open the printed URL and select **Guide me → Create a project**. The [example](examples/browser/main.js) stores data in memory and uses only the DOM and Core packages at runtime.

## Try the studio

Use Node 24 and npm. From the repository root run `npm ci`, then `npm run demo`. Open the local address printed by Vite. Select **Guide me → Create a project**. The demo uses in-memory records. Try a duplicate name, enable **Simulate one failed save** before starting, or turn on **Read-only mode**.

## Choose an integration

| Environment | Package | Entry point |
| --- | --- | --- |
| Plain JavaScript or TypeScript | [@iterhint/dom](packages/dom) | createIterHint |
| React | [@iterhint/react](packages/react) | useIterHint |
| Vue 3.5 | [@iterhint/vue](packages/vue) | useIterHint |
| Angular 20 | [@iterhint/angular](packages/angular) | injectIterHint |
| Svelte 5 | [@iterhint/svelte](packages/svelte) | iterHint action |
| Custom renderer | [@iterhint/core](packages/core) | createController |

See the [browser integration](packages/dom) for a task definition and the [working framework examples](tests/adapters.js) for lifecycle integration.
The browser adapters use stable tasks and controls marked with `data-iterhint`. React retains its existing target bindings.

## Public installation

Choose the command for your application. All packages use ESM.

| Environment | npm | Bun |
| --- | --- | --- |
| JavaScript or TypeScript | `npm install @iterhint/dom` | `bun add @iterhint/dom` |
| React | `npm install @iterhint/react` | `bun add @iterhint/react` |
| Vue | `npm install @iterhint/vue @iterhint/dom` | `bun add @iterhint/vue @iterhint/dom` |
| Angular | `npm install @iterhint/angular @iterhint/dom` | `bun add @iterhint/angular @iterhint/dom` |
| Svelte | `npm install @iterhint/svelte @iterhint/dom` | `bun add @iterhint/svelte @iterhint/dom` |
| Custom renderer | `npm install @iterhint/core` | `bun add @iterhint/core` |

Import `@iterhint/react/styles.css` once for React or `@iterhint/dom/styles.css` for the other browser integrations.

## Local development

Run `npm run build`. The workspace contains six ESM packages with TypeScript declarations. The React adapter uses Base UI and Lucide. It ships its own stylesheet and needs no Tailwind configuration.

- [@iterhint/core](packages/core) exposes `createController`, `validateGuide` and `nextStep` for immutable host snapshots.
- [@iterhint/react](packages/react) exposes `useIterHint`, plus `useTaskGuide`, `GuideSlot`, `GuideMenu` and `GuideHint` for custom flows.
- [Studio](examples/studio/main.tsx) demonstrates a modal form, search and filtering.
- [Agent skill](skills/iterhint/SKILL.md) explains how to discover and implement workflows. It is optional and stays outside the runtime.

For internal testing, build first and pack core, dom and your preferred adapter with `npm pack ./packages/<name>`. Install their local tarballs together alongside the host framework. Import `@iterhint/dom/styles.css` once for the browser adapters or keep the existing React stylesheet import.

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

## Verification

- `npm run check` builds the packages, runs the core tests, type-checks and builds the demo, then exercises it in a headless browser. Windows defaults to Edge. On other systems install Playwright Chromium with `npx playwright install chromium`. Set `ITERHINT_BROWSER` to override the browser channel.
- `npm run test:pack` after building checks both tarballs in an isolated consumer using the npm cache.
- Manual accessibility checks should include actual screen-reader announcements of prompt changes, restored focus, 200% zoom, forced colours and reduced motion.

See [release notes](CHANGELOG.md) and [reference workflows](docs/handover.md).

## Licence

[MIT](LICENSE)

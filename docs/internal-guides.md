# Guide features

The examples below use the React integration.

## Menu

Search appears above eight available tasks. Pass searchable as true or false to override.
Search matches title, description and category. Arrow Down focuses the first result and
Enter starts it. J and K work inside the list. Recommended tasks appear first.
Supply tasks in category order to group related actions under a heading.
Completion suggestions retain their explicit order.

## Target resolution

Pass resolveTargets as true to use DOM discovery. Spread guide.target(id) onto
the actual controls. A step with a fallback enables discovery for that step automatically.

```tsx
{
  id: "name",
  target: "name",
  instruction: "Enter the project name.",
  fallback: { target: "edit", instruction: "Select Edit to enable changes." },
  satisfied: state => state.nameValid
}
```

A usable primary control wins. For a hidden panel with an ID, IterHint looks for
a collapsed trigger with matching aria-controls and aria-expanded="false".
Set data-ih-expand on that trigger for custom instructions. Otherwise a usable
fallback can lead the user back to the primary control. The guide never clicks it.
Discovery observes the current document while a step is active.

## Nested tasks and navigation

Keep useIterHint, its menu and its cursor mounted above routes and pass the latest
snapshot and all eligible tasks. Keep scope stable across screens in the same
workspace. Change scope on user or workspace switches to cancel the entire chain.
Keep each snapshot immutable and limited to the data required by the guide.

- Call guide.startNested("child-id") during a running guide. It returns false for
  an unavailable task or a cycle. The parent retains its original snapshot.
- Use guide.resumeParent() or the Return action to resume. A completed child
  offers the parent first. Dismissing completion ends the chain.
- Set autoPortal to true and render guide.hint once in the persistent owner to
  move it into the target's nearest dialog. Render it manually for custom focus scopes.
- A task may supply confirmation(stepId, snapshot) returning { label, confirm }
  or undefined. The callback belongs to the host. Progress still depends on
  satisfied and succeeded. Keep confirmations out of destructive operations.
- For a route-local guide, mount useWorkspaceCompletion(workspaceId) above routes
  and render its dialog. Call its show(message) from a confirmed success handler
  before leaving the route. Only the message survives. This hook does not persist
  state through a full page reload.

Run npm run verify to test the demo, journey fixture and isolated package installation.

## Browser workflows in local development

Use createIterHint in plain JavaScript, useBrowserGuide in React, useIterHint in Vue,
injectIterHint in Angular or the iterHint Svelte action. React's useBrowserGuide returns
a ref to a DOM instance and renders its own controls. Pass a mounted trigger element,
keep task definitions stable, and pass an immutable snapshot as initial on each render.
Existing React useIterHint integrations can continue using their React-rendered controls.
The Svelte action accepts an onMount callback that receives the browser instance.

Each browser task may supply controls keyed by step target IDs. Unmapped IDs use
data-iterhint. Strings are CSS selectors. Regular expressions match aria-label, title
or control text. The current open dialog takes precedence inside the configured root.
Use observeAttributes in instance options to include application-specific markers.

```ts
const exportOptions = {
  controls: { save: /^Export$/, open: "#open-report" },
  visibleWhen: "[data-can-export]",
  recovery: {
    error: "#export-error",
    disabledText: "Select a date range first.",
    prerequisites: [{ target: "open", instruction: "Reopen the report." }]
  },
  revision: state => state.recordId,
  recommendWhen: state => state.ready,
  completeOn: {
    event: "report-exported",
    matches: (event, state) => event.detail.operationId === state.pendingId
  }
}
```

Spread these options into a task with a save target. Dispatch completion events on
document after confirmed success. Use a unique operation ID. The succeeded predicate
also remains active. onActivate(stepId, event) observes clicks including child icons.
Let the host update the snapshot to advance. Use available for permissions and
visibleWhen for menu discovery. A revision change starts a fresh baseline.

Use review keyed by step ID with withoutTarget to show instructions during a handoff.
Keep the step's logical target ID. A sensitive review offers Finish guide and calls
onGuidanceFinished without invoking the task's confirmation or showing success.
Call instance.register(tasks) to merge task groups and invoke the returned cleanup
function when their owner unmounts. IDs must be unique across groups.

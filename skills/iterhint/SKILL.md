---
name: iterhint
description: Integrate, extend or audit IterHint task-based guided help in a web application. Use for real workflows driven by host state, with cursor targets, validation, accessible guide menus and completion suggestions.
---

# IterHint

Match the requested scope. For an audit, report findings before editing. For an implementation, follow the existing application conventions and test the resulting interaction.

1. Trace the actual route, permission gates, dialog or menu ownership, validation and mutation outcomes. List each supported task with its start, target, advance condition, recovery route and success signal. Separate read-only tasks from mutations.
2. Inspect the installed package version. Use @iterhint/react for React, @iterhint/core for custom renderers, or a matching installed browser adapter. Check availability first. Internal packages include @iterhint/dom, @iterhint/vue, @iterhint/angular and @iterhint/svelte. Import the React stylesheet for React or @iterhint/dom/styles.css for browser adapters.
3. Define `Task<S>[]` with unique IDs, title, description, ordered steps, success copy and permitted suggestion IDs. Each step has id, target, instruction and satisfied(snapshot). Check succeeded(snapshot, initial) against confirmation of the user's operation. Use a stable operation or revision ID. Keep predicates pure and snapshots minimal. Never put sensitive field values in prompt copy.
4. For browser adapters bind data-iterhint to stable controls, pass immutable snapshots and dispose on unmount. Use createIterHint for plain JavaScript, useIterHint for Vue, injectIterHint for Angular or the iterHint action for Svelte. For React call `useIterHint(tasks, snapshot, { busy, scope })` once in a persistent screen owner. Scope by user and workspace. Render menu in the header, cursor once, and hint exactly once inside the active modal focus boundary or screen. Spread `guide.target("stable-id")` on one mounted DOM control per active target. Compose existing refs, including cleanup. For rows, select by record identity and expose hover-only actions on focus or when targeted.
5. The host controls every write. Keep confirmation dialogs, shortcuts and field validation intact. Wait for success, allow retries, and distinguish a failed refresh from a failed write. Prevent stale results from a cancelled or replaced request from updating the new task. Never perform a real mutation just to test a guide.
6. Exercise the normal path and failure paths using fixtures. Check Tab, arrows, J/K, Home/End, Enter, Escape, permission loss, pause/resume, cancellation, portal continuity, clipping and reduced motion. Check the five-second pulse, ten-second fade, fifteen-second spotlight and immediate dismissal on input. Confirm the final suggestions respect permissions.

Report changed files, verified flows and remaining limitations. Keep installation of the skill, publication and remote changes separate from local implementation.

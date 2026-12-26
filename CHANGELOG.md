# Changelog

## 0.1.10

Includes the guide improvements from internal milestones 0.1.6 through 0.1.9.

Batch DOM observations, reuse lookups per render, preserve directory focus and test the shared runtime across frameworks.

## 0.1.9 (internal)

Register task groups with cleanup, refresh recommendations from state, and reset session baselines on record changes.

## 0.1.8 (internal)

Match host completion events to sessions, allow unanchored review prompts and finish sensitive guidance separately from task success.

## 0.1.7 (internal)

Offer opt-in prerequisite recovery, blocked control explanations and scoped error targets without advancing the task.

## 0.1.6 (internal)

Resolve controls in the active dialog by selector or label, observe task visibility and recognise nested activations.

## 0.1.5 · 16 December 2026

Includes the internal milestones below from 0.1.1 through 0.1.4.

Add a browser runtime with Vue, Angular and Svelte integrations. Share positioning, target selection, spotlight geometry and styles with React.

## 0.1.4 (internal)

Preserve nested sessions, portal prompts into active dialogs, support host confirmation actions and show completion across routes.

## 0.1.3 (internal)

Resolve eligible targets, collapsed section prerequisites and optional fallback instructions.

## 0.1.2 (internal)

Search by guide name, description or category, prioritise recommended actions and support keyboard selection.

## 0.1.1 (internal)

Guard disconnected prompts, fall back when native popovers fail and fade only overflowing guide list edges.

## 0.1.0 · 14 December 2026

Initial release. The reference behaviour comes from QPayroll commit 799750e44.

- Framework-independent workflow controller with scoped sessions, validation, pause, retry and completion.
- React task adapter and low-level components with a keyboard-accessible picker, permission-filtered suggestions, cursor continuity, adaptive popovers and a feathered inactivity spotlight.
- Scoped CSS, theme variables, reduced-motion handling and forced-colour support.
- Studio example, local package smoke test, browser checks and companion development skill.

The application-specific Banks catalogue stays in QPayroll. The Studio demo includes a persistent theme selector.

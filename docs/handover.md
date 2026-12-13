# IterHint development handover

14 December 2026

IterHint guides people through real work. The user performs each action. The host application supplies the current state, validation results, permissions and confirmation of success. No AI, network service or telemetry is required at runtime. A future coding-agent skill will help developers author guides.

## Repository and release plan

Keep work on local development. Do not push development or move changes to main without explicit direction. Packages are private during extraction. The proposed public site is iterhint.tapiwax.com. No npm scope, licence, release or public branding clearance is assumed.

## Reference behaviour

The reference is the QPayroll desktop Banks module at commit 799750e44. Leave the existing integration operational until a replacement passes parity checks. The extracted runtime contains shared UI behaviour. Keep payroll workflows, application branding, customer data and private fixtures in the host.

- The header offers Guide me beside notifications only when at least one task is available. Keep the existing overview tour separate.
- Start and finish in a bottom-centred panel with a dimmed backdrop, descriptions and step counts. Completion offers three relevant permitted suggestions, All guides and Dismiss. A new guide may reuse a compatible open profile.
- Start with focus on the first option. Arrow keys and J/K move focus, Home/End jump, Tab leaves the list, Enter/Space activate and Escape dismisses. Restore focus and keep background shortcuts inactive.
- Keep a single non-interactive cursor mounted during target changes. Move from its current location over 500 ms, ignoring hidden, closing or zero-size targets. Scroll the target into view. Never move the real pointer or steal input focus.
- Pop the instruction out and back in near the pointer. Avoid covering fields, adjacent actions or viewport edges. Reposition on resize, scrolling, portal transitions and layout changes. Keep controls inside the dialog focus scope. Announce progress and instructions, with Pause, Resume and End guide.
- After 5 seconds idle, pulse. At 10 seconds begin dimming and blurring, reaching full intensity at 15 seconds. Use feathered radial clear areas around the target and hint. Reset on activity or step changes. Suspend while loading, saving, paused, hidden or unfocused. Respect reduced motion and forced colours.
- Re-evaluate steps from host state. Allow shortcuts, prefilled fields, validation regressions, cancellation and retry. Never advance on a click alone when an outcome is required. Ignore stale results after switching guides, organisations or users.

## Parity checklist

| Workflow | Steps | Required outcome |
| --- | ---: | --- |
| Add bank | 4 | Form opened, name and code valid, creation confirmed |
| Edit bank | 4 | Eligible record updated |
| Add branch | 6 | Parent selected, branch code, name and address valid, creation confirmed |
| Edit branch | 4 | Update confirmed |
| Find bank | 2 | Matching profile opened |
| Filter directory | 3 | Status and ownership filters used, then reset |
| Find branch | 2 | Search returned a match |
| Review history | 2 | Audit tab opened |
| Keyboard navigation | 2 | Row selected and opened by keyboard |
| Archive bank or branch | 3 each | Explicit confirmation and successful archive |
| Reinstate bank or branch | 2 each | Warn before immediate action, wait for success |

The five lookup tasks remain available in read-only mode. Branch codes follow the parent code and must be unique within that bank. SWIFT and IBAN are optional. A refresh failure after a successful save must not trigger another save.

## 0.1.0 boundary

The core, React adapter, example, browser checks and agent instructions now live in this workspace. Guide definitions for the thirteen banking workflows remain in the host. The React package provides a declarative adapter and the lower-level integration used by the reference. The project library demo uses synthetic records.

Next work includes broader browser and assistive technology testing, a separate QPayroll migration decision, independent agent trials, licensing and namespace confirmation. See the root README for use and verification.

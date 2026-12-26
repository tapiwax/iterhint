import { useLayoutEffect, useState, useRef } from "react";
import { useBrowserGuide } from "@iterhint/react";
import type { Task } from "@iterhint/dom";

type Snapshot = {
  project: string;
  open: boolean;
  pending: number;
  exports: number;
  reviewed: boolean;
};
const revision = (s: Snapshot) => s.project;
const tasks: Task<Snapshot>[] = [
  {
    id: "export",
    title: "Export a project",
    category: "Reports",
    description: "Prepare a CSV and wait for the matching export result.",
    revision,
    recommendWhen: (s) => !s.exports,
    controls: { open: "#prepare", save: /^Export CSV$/ },
    recovery: {
      error: "#export-error",
      disabledText: "Select Include project details to enable the export.",
      prerequisites: [
        { target: "open", instruction: "Reopen the export settings." },
      ],
    },
    steps: [
      {
        id: "open",
        target: "open",
        instruction: "Open the export settings.",
        satisfied: (s) => s.open || !!s.pending,
      },
      {
        id: "save",
        target: "save",
        instruction:
          "Select Export CSV. Cancel to test how the guide recovers.",
        satisfied: (s) => !!s.pending,
      },
    ],
    succeeded: () => false,
    completeOn: {
      event: "studio-export",
      matches: (event, s) => {
        const detail = (event as CustomEvent).detail;
        return (
          !!s.pending &&
          detail?.id === s.pending &&
          detail.project === s.project
        );
      },
    },
    success: "Project export confirmed.",
    suggestions: ["review"],
  },
];
const review: Task<Snapshot> = {
  id: "review",
  title: "Review project access",
  description: "Check the sharing decision without changing permissions.",
  category: "Access",
  visibleWhen: "[data-review-ready]",
  recommendWhen: (s) => s.exports > 0,
  revision,
  steps: [
    {
      id: "read",
      target: "brief",
      instruction:
        "Check who can access this project. Switching projects restarts this review.",
      satisfied: (s) => s.reviewed,
    },
    {
      id: "decision",
      target: "share",
      instruction: "Review the sharing setting.",
      satisfied: () => false,
    },
  ],
  review: { read: { withoutTarget: true }, decision: { sensitive: true } },
  succeeded: () => false,
  success: "Review complete.",
};
export function Workflows() {
  const [trigger, bind] = useState<HTMLButtonElement | null>(null);
  const [project, select] = useState("Atlas");
  const [visited, visit] = useState(false);
  const [open, setOpen] = useState(false);
  const [include, setInclude] = useState(false);
  const [fail, setFail] = useState(true);
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(0);
  const [exports, setExports] = useState(0);
  const [access, setAccess] = useState(true);
  const [registered, setRegistered] = useState(true);
  const [reviewed, setReviewed] = useState(false);
  const [shared, setShared] = useState(false);
  const [status, report] = useState("Ready to practise.");
  const serial = useRef(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const guide = useBrowserGuide({
    trigger:trigger??undefined,
    tasks,
    initial: { project, open: visited, pending, exports, reviewed },
    searchable: true,
    observeAttributes: ["data-review-ready"],
  });
  useLayoutEffect(() => {
    if (registered)
      return guide.current?.register([
        {
          ...review,
          confirmation: (id) =>
            id === "read"
              ? { label: "Checked", confirm: () => setReviewed(true) }
              : undefined,
          onGuidanceFinished: () => {
            setReviewed(false);
            report("Review finished. Sharing settings preserved.");
          },
        },
      ]);
  }, [registered, trigger, guide]);
  useLayoutEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);
  function submit() {
    if (fail) {
      setFail(false);
      setError(true);
      return;
    }
    setOpen(false);
    visit(false);
    setPending(++serial.current);
    report("Export queued. Send a result below to test event matching.");
  }
  function result(matches: boolean) {
    const id = matches ? pending : pending - 1;
    document.dispatchEvent(
      new CustomEvent("studio-export", { detail: { id, project } }),
    );
    if (!matches) {
      report("Unrelated result ignored. Still waiting for this export.");
      return;
    }
    setPending(0);
    setExports((n) => n + 1);
    report(project + " export confirmed.");
  }
  function changeProject(name: string) {
    select(name);
    visit(false);
    setReviewed(false);
    setExports(0);
    setPending(0);
    setInclude(false);
    setError(false);
    setShared(false);
    report("Switched to " + name + ". Guide progress reset.");
  }
  return (
    <section className="workflows">
      <div className="heading">
        <div>
          <small>Studio / Workflows</small>
          <h1>Project workspace</h1>
        </div>
        <button ref={bind} className="primary">
          Guide me
        </button>
      </div>
      <p>
        Choose <b>Guide me</b> to try an export or review access. All actions
        are simulated.
      </p>
      <div className="tools">
        <label>
          Project{" "}
          <select
            value={project}
            onChange={(e) => changeProject(e.target.value)}
          >
            <option>Atlas</option>
            <option>Orchard</option>
          </select>
        </label>
      </div>
      <div className="workflow-row">
        <div>
          <h2>Project export</h2>
          <small>
            {exports} confirmed for {project}
          </small>
        </div>
        {pending ? (
          <div className="tools">
            <button onClick={() => result(false)}>Send unrelated result</button>
            <button onClick={() => result(true)}>Confirm export</button>
          </div>
        ) : (
          <button
            id="prepare"
            onClick={() => {
              visit(true);
              setOpen(true);
            }}
          >
            Export settings
          </button>
        )}
      </div>
      {access && (
        <div className="workflow-row" data-review-ready="">
          <div>
            <h2>Project access</h2>
            <small>
              {shared
                ? "Visible to the team"
                : "Only project owners have access"}
            </small>
          </div>
          <button data-iterhint="share" onClick={() => setShared(!shared)}>
            {shared ? "Make private" : "Share with team"}
          </button>
        </div>
      )}
      <p role="status">{status}</p>
      <aside>
        <label>
          <input
            type="checkbox"
            checked={fail}
            onChange={(e) => setFail(e.target.checked)}
          />
          Fail next export
        </label>
        <label>
          <input
            type="checkbox"
            checked={access}
            onChange={(e) => setAccess(e.target.checked)}
          />
          Show access controls
        </label>
        <label>
          <input
            type="checkbox"
            checked={registered}
            onChange={(e) => setRegistered(e.target.checked)}
          />
          Register access guide
        </label>
      </aside>
      <dialog
        className="export-panel"
        ref={dialog}
        aria-label="Export settings"
        onCancel={() => setOpen(false)}
      >
        <h2>Export {project}</h2>
        <p>
          <label>
            <input
              type="checkbox"
              checked={include}
              onChange={(e) => setInclude(e.target.checked)}
            />{" "}
            Include project details
          </label>
        </p>
        {error && (
          <p id="export-error" role="alert">
            The export failed.{" "}
            <button onClick={() => setError(false)}>Clear error</button> and
            retry.
          </p>
        )}
        <div className="tools">
          <button onClick={() => setOpen(false)}>Cancel</button>
          <button aria-label="Export CSV" disabled={!include} onClick={submit}>
            <span aria-hidden="true">↓</span> Export CSV
          </button>
        </div>
      </dialog>
    </section>
  );
}

import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { useIterHint, useWorkspaceCompletion } from "@iterhint/react";
function Screen({ leave }) {
  const [expanded, expand] = useState(false),
    [enabled, enable] = useState(false),
    [done, finish] = useState(false);
  const tasks = Array.from({ length: 10 }, (_, n) => ({
    id: String(n),
    title: n === 9 ? "Parent" : "Task " + n,
    category: n === 9 ? "Accounts" : "Other",
    recommended: n === 9,
    description: "Action " + n,
    success: "Completed " + n,
    steps: [
      {
        id: "save",
        target: n === 9 ? "field" : "child",
        instruction: n === 9 ? "Use field" : "Check details",
        satisfied: () => false,
        fallback:
          n === 9
            ? { target: "unlock", instruction: "Enable editing" }
            : undefined,
      },
    ],
    succeeded: (now, initial) => (n === 9 ? initial.enabled : now.done),
    confirmation:
      n === 0
        ? () => ({ label: "Confirm details", confirm: () => finish(true) })
        : undefined,
  }));
  const g = useIterHint(
    tasks,
    { enabled, done },
    { autoPortal: true, resolveTargets: true },
  );
  return (
    <>
      {g.menu}
      {g.cursor}
      {g.hint}
      <button
        aria-controls="panel"
        aria-expanded={expanded}
        onClick={() => expand(true)}
      >
        Expand
      </button>
      <div id="panel" hidden={!expanded}>
        <input disabled={!enabled} {...g.target("field")} />
      </div>
      <button {...g.target("unlock")} onClick={() => enable(true)}>
        Unlock
      </button>
      <button onClick={() => g.startNested("0")}>Start child</button>
      <div role="dialog">
        <button {...g.target("child")}>Child control</button>
      </div>
      <button onClick={leave}>Finish route</button>
    </>
  );
}
function App() {
  const [left, setLeft] = useState(false);
  const notice = useWorkspaceCompletion("one");
  return (
    <>
      {!left && (
        <Screen
          leave={() => {
            setLeft(true);
            notice.show("Route complete");
          }}
        />
      )}
      {notice.dialog}
    </>
  );
}
createRoot(document.body.appendChild(document.createElement("div"))).render(
  <App />,
);

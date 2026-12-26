import { StrictMode, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Dialog } from "@base-ui/react/dialog";
import { useIterHint, type Task } from "@iterhint/react";
import "@iterhint/react/styles.css";
import "./studio.css";
import { Workflows } from "./workflows";
const workflows = new URLSearchParams(location.search).has("workflows");

const themeKey = "iterhint.studio.theme";

function ThemeControl() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(themeKey);
      return saved === "dark" || saved === "light" ? saved : "system";
    } catch {
      return "system";
    }
  });

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <select
      className="theme"
      aria-label="Theme"
      title="Theme"
      value={theme}
      onChange={(event) => {
        const value = event.currentTarget.value;
        setTheme(value);
        try {
          localStorage.setItem(themeKey, value);
        } catch {
          // The selection still works when storage is unavailable.
        }
      }}
    >
      <option value="system">System</option>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
    </select>
  );
}

type Snapshot = {
  open: boolean;
  named: boolean;
  color: string;
  saving: boolean;
  version: number;
  query: string;
  matches: number;
  readonly: boolean;
  filtered: boolean;
  resets: number;
};

const tasks: Task<Snapshot>[] = [
  {
    id: "new",
    title: "Create a project",
    description: "Name a project and pick its label colour.",
    available: (s) => !s.readonly,
    steps: [
      {
        id: "open",
        target: "new",
        instruction: "Click New project.",
        satisfied: (s) => s.open,
      },
      {
        id: "name",
        target: "name",
        instruction: "Enter a unique project name.",
        satisfied: (s) => s.named,
      },
      {
        id: "colour",
        target: "colour",
        instruction: "Choose a label colour.",
        satisfied: (s) => !!s.color,
      },
      {
        id: "save",
        target: "save",
        instruction: "Click Save project.",
        satisfied: (s) => s.saving,
      },
    ],
    succeeded: (s, initial) => s.version > initial.version,
    success: "Project created.",
    suggestions: ["find", "filter", "new"],
  },
  {
    id: "find",
    title: "Find a project",
    description: "Look up a project by name.",
    steps: [
      {
        id: "query",
        target: "search",
        instruction: "Enter a project name, then press Enter.",
        satisfied: () => false,
      },
    ],
    succeeded: (s, initial) => s.matches > initial.matches,
    success: "Project found.",
    suggestions: ["filter", "new"],
  },
  {
    id: "filter",
    title: "Filter by colour",
    description: "Explore a label, then return to all projects.",
    steps: [
      {
        id: "choose",
        target: "filter",
        instruction: "Select a colour.",
        satisfied: (s) => s.filtered,
      },
      {
        id: "reset",
        target: "clear",
        instruction: "Click Clear filter.",
        satisfied: () => false,
      },
    ],
    succeeded: (s, initial) => s.resets > initial.resets,
    success: "Filter cleared.",
    suggestions: ["new", "find"],
  },
];

const colours = ["Indigo", "Amber", "Jade"];
function Studio() {
  const [items, setItems] = useState(
    ["Field recordings", "Atlas sketches", "Type specimens"].map((name, i) => ({
      name,
      color: colours[i]!,
    })),
  );
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [matches, setMatches] = useState(0);
  const [resets, setResets] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fail, setFail] = useState(false);
  const [readonly, setReadonly] = useState(false);
  const duplicate = items.some(
    (item) => item.name.toLowerCase() === name.trim().toLowerCase(),
  );
  const named = !!name.trim() && !duplicate;
  const visible = items.filter(
    (item) =>
      (!filter || item.color === filter) &&
      item.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const guide = useIterHint(
    tasks,
    {
      open,
      named,
      color,
      saving,
      version: items.length,
      query,
      matches,
      readonly,
      filtered: !!filter,
      resets,
    },
    { busy: saving, waiting: "Saving project…" },
  );

  function changeOpen(value: boolean) {
    if (saving) return;
    setName("");
    setColor("");
    setError("");
    setOpen(value);
  }
  async function save() {
    if (!named || !color || saving || readonly) return;
    setSaving(true);
    await new Promise((resolve) => setTimeout(resolve, 600));
    setSaving(false);
    if (fail) {
      setFail(false);
      setError("Could not save. Try again.");
      return;
    }
    setItems((previous) => [{ name: name.trim(), color }, ...previous]);
    setQuery("");
    setFilter("");
    setOpen(false);
  }
  const options = colours.map((value) => <option key={value}>{value}</option>);
  return (
    <main>
      <header>
        <div>
          <strong>IterHint</strong>
          <a href={workflows ? "./" : "?workflows"}>
            {workflows ? "Project library" : "Workflows"}
          </a>
        </div>
        <div>
          <ThemeControl />
          {!workflows && <>Guide me {guide.menu}</>}
        </div>
      </header>
      {workflows ? (
        <Workflows />
      ) : (
        <section>
          <div className="heading">
            <div>
              <small>Studio / Library</small>
              <h1>Projects</h1>
            </div>
            <button
              className="primary"
              {...guide.target("new")}
              disabled={readonly}
              onClick={() => changeOpen(true)}
            >
              New project
            </button>
          </div>
          <div className="tools">
            <input
              {...guide.target("search")}
              type="search"
              aria-label="Search projects"
              placeholder="Search projects"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && query.trim() && visible.length)
                  setMatches((n) => n + 1);
              }}
            />
            <select
              {...guide.target("filter")}
              value={filter}
              aria-label="Filter by colour"
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All colours</option>
              {options}
            </select>
            {filter && (
              <button
                {...guide.target("clear")}
                onClick={() => {
                  setFilter("");
                  setResets((n) => n + 1);
                }}
              >
                Clear filter
              </button>
            )}
          </div>
          <ul className="projects">
            {visible.map((item) => (
              <li key={item.name}>
                <i data-color={item.color} />
                {item.name}
                <small>{item.color}</small>
              </li>
            ))}
          </ul>
          {!visible.length && <p>No matches. Change the search or filter.</p>}
          <aside>
            <label>
              <input
                type="checkbox"
                checked={readonly}
                onChange={(e) => setReadonly(e.target.checked)}
              />{" "}
              Read-only mode
            </label>
            <label>
              <input
                type="checkbox"
                checked={fail}
                onChange={(e) => setFail(e.target.checked)}
              />{" "}
              Simulate one failed save
            </label>
          </aside>
        </section>
      )}
      {guide.cursor}
      {!open && guide.hint}
      <Dialog.Root open={open} onOpenChange={changeOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="shade" />
          <Dialog.Popup className="editor">
            <Dialog.Title>New project</Dialog.Title>
            <Dialog.Description>
              Projects live in this tab until you reload.
            </Dialog.Description>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save();
              }}
            >
              <label>
                Project name
                <input
                  {...guide.target("name")}
                  required
                  disabled={saving}
                  value={name}
                  aria-invalid={duplicate}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              {duplicate && (
                <span role="alert">That name is already in use.</span>
              )}
              <label>
                Label colour
                <select
                  {...guide.target("colour")}
                  required
                  value={color}
                  disabled={saving}
                  onChange={(e) => setColor(e.target.value)}
                >
                  <option value="">Choose a colour</option>
                  {options}
                </select>
              </label>
              {error && <span role="alert">{error}</span>}
              <div className="tools">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => changeOpen(false)}
                >
                  Cancel
                </button>
                <button
                  {...guide.target("save")}
                  className="primary"
                  disabled={saving || !named || !color}
                >
                  Save project
                </button>
              </div>
            </form>
            {open && guide.hint}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Studio />
  </StrictMode>,
);

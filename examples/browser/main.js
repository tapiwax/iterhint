import { createIterHint } from "@iterhint/dom";
import "@iterhint/dom/styles.css";
const form = document.querySelector("form");
const name = form.querySelector("input");
const projects = document.querySelector("main ul");
const status = document.querySelector("output");
const snapshot = () => ({
  valid: !!name.value.trim(),
  count: projects.childElementCount,
});
const guide = createIterHint({
  trigger: document.querySelector("#help"),
  root: document.querySelector("main"),
  initial: snapshot(),
  tasks: [
    {
      id: "create",
      title: "Create a project",
      description: "Name your project and add it to this list.",
      steps: [
        {
          id: "name",
          target: "name",
          instruction: "Enter a project name.",
          satisfied: (s) => s.valid,
        },
        {
          id: "save",
          target: "save",
          instruction: "Select Create project.",
          satisfied: () => false,
        },
      ],
      succeeded: (now, before) => now.count > before.count,
      success: "Project created.",
    },
  ],
});
name.addEventListener("input", () => guide.update(snapshot()));
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = name.value.trim();
  if (!value) return name.focus();
  if (
    Array.from(projects.children).some((item) => item.textContent === value)
  ) {
    status.textContent = "That project already exists. Choose another name.";
    name.select();
    return;
  }
  const item = document.createElement("li");
  item.textContent = value;
  projects.append(item);
  form.reset();
  status.textContent = "Saved for this session.";
  guide.update(snapshot());
});

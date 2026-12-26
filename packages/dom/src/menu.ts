import type { Task } from "./index.js";
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = "",
  text = "",
) {
  const node = document.createElement(tag);
  node.className = cls;
  if (text) node.textContent = text;
  return node;
}
export function button(label: string, action: () => void, cls = "") {
  const b = el("button", cls, label);
  b.type = "button";
  b.onclick = action;
  return b;
}

export function directory<S>(
  title: string,
  tasks: readonly Task<S>[],
  choose: (id: string) => void,
  close: () => void,
  summary: boolean,
  searchable?: boolean,
  back?: () => void,
  restore?: { query: string; searching: boolean; id?: string },
) {
  const dialog = el("dialog", "ih-panel");
  dialog.setAttribute("aria-label", title);
  const header = el("header", "ih-header");
  const exit = button("×", close, "ih-close");
  exit.setAttribute("aria-label", "Close");
  header.append(
    el("h2", "ih-title", title),
    el(
      "p",
      "",
      summary
        ? tasks.length || back
          ? "Would you like help with another task?"
          : "Task complete."
        : "Choose a task and follow the instructions.",
    ),
    exit,
  );
  dialog.append(header);
  const search = el("input", "ih-search");
  search.type = "search";
  search.placeholder = "Search guides";
  search.setAttribute("aria-label", "Search guides");
  search.value = restore?.query ?? "";
  if (
    !summary &&
    (searchable ?? (tasks.length > 8 || !!search.value || restore?.searching))
  )
    dialog.append(search);
  const list = el("ul", "ih-list");
  list.setAttribute(
    "aria-label",
    summary ? "Suggested guides" : "Available guides",
  );
  dialog.append(list);
  if (summary) {
    const footer = el("div", "ih-footer");
    footer.append(button("Dismiss", close));
    dialog.append(footer);
  }
  function refresh() {
    const top = list.scrollTop > 1,
      bottom = list.scrollHeight - list.clientHeight - list.scrollTop > 1;
    list.style.maskImage =
      top || bottom
        ? "linear-gradient(to bottom," +
          (top ? "transparent,black 1rem" : "black") +
          "," +
          (bottom ? "black calc(100% - 1rem),transparent" : "black") +
          ")"
        : "none";
  }
  const resize = new ResizeObserver(refresh);
  list.onscroll = refresh;
  function draw() {
    resize.disconnect();
    list.replaceChildren();
    const q = search.value.trim().toLocaleLowerCase();
    const rows = tasks.filter((t) =>
      [t.title, t.category, t.description]
        .join(" ")
        .toLocaleLowerCase()
        .includes(q),
    );
    if (!summary)
      rows.sort((a, b) => Number(!!b.recommended) - Number(!!a.recommended));
    if (back) {
      const li = el("li");
      li.append(button("Return to previous guide", back, "ih-option"));
      list.append(li);
    }
    rows.forEach((t, n) => {
      const li = el("li");
      if (!summary && t.category && t.category !== rows[n - 1]?.category)
        li.append(el("h3", "ih-category", t.category));
      const option = button("", () => choose(t.id), "ih-option");
      option.dataset.task = t.id;
      const copy = el("span", "ih-copy"),
        text = el("span", "ih-text");
      text.append(
        el("span", "ih-label", t.title),
        el(
          "span",
          "ih-desc",
          (t.recommended && !summary ? "Recommended · " : "") + t.description,
        ),
      );
      copy.append(
        text,
        el(
          "span",
          "ih-count",
          t.steps.length + (t.steps.length === 1 ? " step" : " steps"),
        ),
      );
      option.append(copy);
      li.append(option);
      list.append(li);
    });
    if (!summary && !rows.length) {
      const empty = el(
        "li",
        "ih-category",
        "No matching guides. Try a different search.",
      );
      empty.setAttribute("role", "status");
      list.append(empty);
    }
    list.scrollTop = 0;
    list
      .querySelectorAll("button")
      .forEach((b, i) => (b.tabIndex = i ? -1 : 0));
    resize.observe(list);
    Array.from(list.children).forEach((child) => resize.observe(child));
  }
  search.oninput = draw;
  search.onkeydown = (e) => {
    if (e.isComposing) return;
    const first = list.querySelector("button");
    if (e.key === "ArrowDown" || e.key === "Enter") {
      e.preventDefault();
      if (e.key === "Enter") first?.click();
      else first?.focus();
    }
  };
  list.addEventListener("focusin", (e) =>
    list
      .querySelectorAll("button")
      .forEach((b) => (b.tabIndex = b === e.target ? 0 : -1)),
  );
  list.onkeydown = (e) => {
    if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey)
      return;
    const items = Array.from(list.querySelectorAll("button")),
      i = items.indexOf(e.target as HTMLButtonElement);
    const next: Record<string, number> = {
      j: i + 1,
      arrowdown: i + 1,
      k: i - 1,
      arrowup: i - 1,
      home: 0,
      end: items.length - 1,
    };
    const n = next[e.key.toLowerCase()];
    if (typeof n !== "number") return;
    e.preventDefault();
    e.stopPropagation();
    items[Math.max(0, Math.min(n, items.length - 1))]?.focus();
  };
  draw();
  dialog.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  document.body.append(dialog);
  const first =
    list.querySelector("button") ??
    dialog.querySelector<HTMLButtonElement>(".ih-footer button") ??
    exit;
  const previous = restore?.id
    ? Array.from(list.querySelectorAll("button")).find(
        (b) => b.dataset.task === restore.id,
      )
    : undefined;
  const focus =
    restore?.searching && search.parentElement ? search : (previous ?? first);
  focus.autofocus = true;
  dialog.showModal();
  return {
    snapshot: () => ({
      query: search.value,
      searching: document.activeElement === search,
      id: (document.activeElement as HTMLElement | null)?.dataset.task,
    }),
    close: () => {
      resize.disconnect();
      dialog.close();
      dialog.remove();
    },
  };
}

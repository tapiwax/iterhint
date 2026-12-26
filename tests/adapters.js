import { createIterHint } from "@iterhint/dom";
import { useIterHint } from "@iterhint/vue";
import { ref, h, createApp } from "vue";
import "@angular/compiler";
import {
  Component,
  signal,
  provideZonelessChangeDetection,
} from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { injectIterHint } from "@iterhint/angular";
import { mount, unmount } from "svelte";
import App from "./adapter.svelte";
import React from "react";
import { createRoot } from "react-dom/client";
import { useBrowserGuide } from "@iterhint/react";
const tasks = [
  {
    id: "create",
    title: "Create",
    description: "Example",
    controls: { save: /^Save$/ },
    onActivate: () => window.activations++,

    success: "Saved",
    steps: [
      {
        id: "save",
        target: "save",
        instruction: "Save changes",
        satisfied: () => false,
      },
    ],
    succeeded: (now, initial) => now > initial,
  },
];
const root = document.querySelector("app-root");
const opts = (initial) => ({
  initial,
  tasks,
  trigger: document.querySelector("#help"),
  searchable: true,
});
const html =
  '<button id="help">Help</button><button data-iterhint="save">Save</button>';
window.setup = async (name) => {
  window.activations = 0;
  if (name === "react") {
    const app = createRoot(root);
    function Screen() {
      const [n, set] = React.useState(0);
      const [trigger, bind] = React.useState(null);
      useBrowserGuide({ ...opts(n), trigger });
      return React.createElement(
        "div",
        null,
        React.createElement("button", { ref: bind }, "Help"),
        React.createElement("button", { onClick: () => set(n + 1) }, "Save"),
      );
    }
    app.render(React.createElement(Screen));
    window.dispose = () => app.unmount();
  } else if (name === "dom") {
    root.innerHTML = html.replace(
      ">Save</button>",
      "><span>Save</span></button>",
    );
    let n = 0;
    const api = createIterHint({
      ...opts(n),
      observeAttributes: ["data-ready"],
    });
    root.lastChild.onclick = () => api.update(++n);
    window.api = api;
    window.dispose = api.destroy;
  } else if (name === "vue") {
    const app = createApp({
      setup() {
        const n = ref(0);
        useIterHint(() => opts(n.value));
        return () =>
          h("div", [
            h("button", { id: "help" }, "Help"),
            h(
              "button",
              { "data-iterhint": "save", onClick: () => n.value++ },
              "Save",
            ),
          ]);
      },
    });
    app.mount(root);
    window.dispose = () => app.unmount();
  } else if (name === "angular") {
    class Host {
      n = signal(0);
      guide = injectIterHint(() => opts(this.n()));
      save() {
        this.n.update((x) => x + 1);
      }
    }
    Component({
      selector: "app-root",
      standalone: true,
      template: html.replace("data-iterhint", '(click)="save()" data-iterhint'),
    })(Host);
    const app = await bootstrapApplication(Host, {
      providers: [provideZonelessChangeDetection()],
    });
    window.dispose = () => app.destroy();
  } else {
    const app = mount(App, { target: root, props: { tasks } });
    window.dispose = () => unmount(app);
  }
};

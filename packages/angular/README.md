# @iterhint/angular

In an Angular component on Angular 20 or later, import @iterhint/dom/styles.css globally.
Define the following fields in the component. Use a button with #help in the template and
data-iterhint="save" on the Save control. Update revision on successful save.

```ts
// import { ElementRef, signal, viewChild } from "@angular/core"
// import { injectIterHint } from "@iterhint/angular"
readonly help = viewChild.required<ElementRef<HTMLButtonElement>>("help")
readonly revision = signal(0)
readonly guide = injectIterHint(() => ({
  trigger: this.help().nativeElement,
  tasks: this.tasks,
  initial: { revision: this.revision() }
}))
```

The returned getter provides access after rendering. DestroyRef handles teardown.

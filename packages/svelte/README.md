# @iterhint/svelte

Use the Svelte 5 action on the guide trigger. The action updates snapshots and disposes
the instance on unmount. Import @iterhint/dom/styles.css once.

```svelte
<script>
  import { iterHint } from "@iterhint/svelte"
  import { tasks } from "./tasks"
  let revision = $state(0)
</script>
<button use:iterHint={{tasks, initial: {revision}}}>Guide me</button>
<button data-iterhint="save" onclick={() => revision++}>Save locally</button>
```

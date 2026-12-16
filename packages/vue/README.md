# @iterhint/vue

Use Vue 3.5 or later in the Vue 3 series. Import @iterhint/dom/styles.css once.
Inside script setup, supply stable tasks and a reactive snapshot. The composable watches
the options after mounting and destroys the guide before unmount.

```vue
<script setup>
import { ref } from "vue"
import { useIterHint } from "@iterhint/vue"
import { tasks } from "./tasks"

const trigger = ref(null)
const revision = ref(0)
const guide = useIterHint(() => ({
  trigger: trigger.value, tasks, initial: { revision: revision.value }
}))
</script>
<template>
  <button ref="trigger">Guide me</button>
  <button data-iterhint="save" @click="revision++">Save locally</button>
</template>
```

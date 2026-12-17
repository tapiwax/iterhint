# @iterhint/core

A framework-independent controller for interactive guides. The host supplies immutable state and confirms success.

`npm install @iterhint/core` or `bun add @iterhint/core`

```js
import { createController } from "@iterhint/core"

const controller = createController()
const session = controller.start({
  id: "details",
  steps: [{ id: "open", target: "details", instruction: "Open details", satisfied: s => s.open }],
  succeeded: s => s.open,
}, { open: false })
console.log(controller.read().status) // active
session.observe({ open: true })
console.log(controller.read().status) // done
session.end()
```

Use session.pause() and session.resume() to suspend guidance. A new session supersedes the last one. When all steps are satisfied, the controller waits for succeeded(current, initial) before reporting completion.

[Documentation](https://github.com/tapiwax/iterhint#readme) · [Demo source](https://github.com/tapiwax/iterhint/tree/main/examples/studio) · [MIT licence](https://github.com/tapiwax/iterhint/blob/main/LICENSE)

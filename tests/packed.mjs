import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve, basename } from "node:path";
import { strict as assert } from "node:assert";

const cwd = mkdtempSync(join(tmpdir(), "iterhint-consumer-"));
const npm = (args, dir = process.cwd()) =>
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
    cwd: dir,
    encoding: "utf8",
  });

try {
  const archives = ["core", "react"].map((name) => {
    const [pkg] = JSON.parse(
      npm(["pack", "./packages/" + name, "--pack-destination", cwd, "--json"]),
    );
    assert.equal(pkg.version, process.env.npm_package_version);
    assert(pkg.files.some((file) => file.path === "dist/index.d.ts"));
    assert(!pkg.files.some((file) => file.path.startsWith("src/")));
    return "./" + pkg.filename;
  });
  writeFileSync(
    join(cwd, "package.json"),
    JSON.stringify({ private: true, type: "module" }),
  );
  npm(
    [
      "install",
      "--offline",
      "--ignore-scripts",
      "--no-fund",
      "--no-audit",
      ...archives,
    ],
    cwd,
  );
  const code = `
    import { createController } from '@iterhint/core'
    import { GuideMenu, useIterHint } from '@iterhint/react'
    import { createElement } from 'react'
    import { renderToString } from 'react-dom/server'
    import { readFileSync } from 'node:fs'
    if (createController().read().status !== 'idle' || !useIterHint) throw Error('Missing exports')
    const html = renderToString(createElement(GuideMenu, {tasks: [{title:'A',description:'Example',start(){}}]}))
    if (!html.includes('Guide me')) throw Error('Menu render failed')
    if (!readFileSync(new URL(import.meta.resolve('@iterhint/react/styles.css')), 'utf8').includes('.ih-prompt')) throw Error('Missing CSS')
  `;
  execFileSync(process.execPath, ["--input-type=module", "-e", code], {
    cwd,
    stdio: "inherit",
  });
  console.log(
    "Both IterHint archives installed and imported in an isolated consumer",
  );
} finally {
  if (
    dirname(resolve(cwd)) !== resolve(tmpdir()) ||
    !basename(cwd).startsWith("iterhint-consumer-")
  ) {
    throw Error("Unexpected temporary directory");
  }
  rmSync(cwd, { recursive: true, force: true });
}

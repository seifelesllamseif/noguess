#!/usr/bin/env node
// What npm puts on the PATH: it starts the program of this system, which npm installed beside it.
const { spawnSync } = require("node:child_process")
const { dirname, join } = require("node:path")

let path
try {
  path = join(dirname(require.resolve(`noguess-${process.platform}-${process.arch}/package.json`)), "noguess")
} catch {
  console.error(`noguess has no build for ${process.platform} ${process.arch}. Install it with: cargo install --git https://github.com/seifelesllamseif/noguess`)
  process.exit(1)
}
const args = process.argv.slice(2)
// The program takes the place of this process, so that no Node stays beside it. An older Node cannot do that, and waits.
process.execve?.(path, [path, ...args], process.env)
const { error, status } = spawnSync(path, args, { stdio: "inherit" })
if (error) console.error(error.message)
process.exit(status ?? 1)

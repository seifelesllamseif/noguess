# Install, update, uninstall

Back to the [README](../README.md).

## Install with your AI

Paste this into Claude Code or any agent that can run commands:

```text
Install noguess (https://github.com/seifelesllamseif/noguess): on macOS run
`brew install seifelesllamseif/tap/noguess`, on Linux `npm install -g noguess`.
It needs Claude Code: check that `claude --version` answers. Then start `noguess`
in the background and give me the whole link it prints, with what comes after the #.
```

## Install

noguess needs [Claude Code](https://claude.com/claude-code), logged in, and Node 22 or
later, which Homebrew brings along.

| | |
|---|---|
| Homebrew | `brew install seifelesllamseif/tap/noguess` |
| npm | `npm install -g noguess` |
| pnpm | `pnpm add -g noguess` |
| bun | `bun add -g noguess` |
| Yarn 1.x | `yarn global add noguess` |

Every one of them installs the same files, and nothing beside them. To try it without
installing: `npx noguess`.

It runs on macOS and Linux. Not on Windows itself: WSL is Linux, and noguess goes in
there next to a Claude Code that is in there too.

To share an idea it uses `cloudflared` if you have it (`brew install cloudflared`), and
`ssh` if not. [How that works](usage.md#sharing-it).

## Update

The way you installed it: `brew upgrade noguess`, or `npm install -g noguess@latest`.
[What changed](../CHANGELOG.md). Your ideas stay as they are.

## Uninstall

1. Remove the program the way you installed it: `brew uninstall noguess`, or
   `npm uninstall -g noguess`.
2. Remove `~/.noguess` only if you no longer want your ideas: they are in there, and
   nothing else on this computer holds them.

A map you handed over to nomiss belongs to its project and stays.

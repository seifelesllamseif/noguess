# Install, update, uninstall

Back to the [README](../README.md).

## Install with your AI

Paste this into Claude Code or any agent that can run commands:

```text
Install noguess (https://github.com/seifelesllamseif/noguess): on macOS run
`brew install seifelesllamseif/tap/noguess`, on Linux `npm install -g noguess-cli`.
It needs Claude Code: check that `claude --version` answers. Then start `noguess`
in the background and give me the whole link it prints, with what comes after the #.
```

## Install

noguess needs [Claude Code](https://claude.com/claude-code), logged in. On macOS or Linux:

```bash
curl -fsSL https://raw.githubusercontent.com/seifelesllamseif/noguess/main/packaging/install.sh | sh
```

It puts the program in `~/.local/bin`, or where `NOGUESS_INSTALL_DIR` says, and
`NOGUESS_VERSION` picks a version. Or with a package manager:

| | |
|---|---|
| Homebrew | `brew install seifelesllamseif/tap/noguess` |
| npm | `npm install -g noguess-cli` |
| pnpm | `pnpm add -g noguess-cli` |
| bun | `bun add -g noguess-cli` |
| Yarn 1.x | `yarn global add noguess-cli` |
| Cargo | `cargo install --git https://github.com/seifelesllamseif/noguess` |

Every one of them installs the same single program. The npm, pnpm, bun and Yarn packages
start it through a few lines for Node, so those four need Node. To try it without
installing: `npx noguess-cli`.

There is a build for macOS and Linux, on ARM and Intel. Not for Windows itself: WSL is
Linux, and noguess goes in there next to a Claude Code that is in there too.

To share an idea it uses `cloudflared` if you have it (`brew install cloudflared`), and
`ssh` if not. [How that works](usage.md#sharing-it).

## Update

The version stands at the foot of the sidebar, beside Help. When there is a newer one, press it,
read what is new and hold **Update**: noguess updates the way you installed it and comes back.

Or by hand: the script again, `brew upgrade noguess`, or `npm install -g noguess-cli@latest`.
[What changed](../CHANGELOG.md). Your ideas stay as they are.

## Uninstall

1. Remove the program the way you installed it: `rm ~/.local/bin/noguess` after the script,
   `brew uninstall noguess`, or `npm uninstall -g noguess-cli`.
2. Remove `~/.noguess` only if you no longer want your ideas: they are in there, and
   nothing else on this computer holds them.

A map you handed over to nomiss belongs to its project and stays.

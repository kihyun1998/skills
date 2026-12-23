# Windows notes

What this machine's Windows setup does that a script or a check run here has to
allow for.

## Telling whether a process opens a console window

Watch the visible top-level windows while the process runs. Its own
`MainWindowHandle` is not the answer. The console window a child opens is owned
by `WindowsTerminal` or `OpenConsole`, not by the child. So a child reads
`MainWindowHandle = 0` while its window is on the person's screen.

Measured in the #78 run (2026-11-20). #100's worker read `MainWindowHandle = 0`
for java and node spawned from a detached Node process and concluded that no
window opened. The person saw the windows. A watcher of visible top-level
windows then saw none during the Windows test set (265 java starts) once every
spawn passed `windowsHide: true`.

A Node process started with `detached: true` on Windows gets a console of its
own. Pass `windowsHide: true` to every `spawn`, `spawnSync`, `execFile` and
`execFileSync` a script makes.

## Codex's Windows sandboxes, as measured for check-it (#146)

`check-it` runs a Codex review in the `unelevated` sandbox with read-only
files and the network on (ADR-0102). The other two were measured on 2026-11-24
(codex-cli 0.171.0) and are not used:

- **MXC** needs no setup but refuses to change directory into a read-only
  tree, so `git diff` and `git status` fail in it.
- **elevated** needs a one-time setup from an elevated process (one UAC
  prompt): `Start-Process -FilePath cmd.exe -ArgumentList '/d','/c','codex
  sandbox setup --elevated --current-user' -Verb RunAs -Wait`. It creates
  sandbox users, firewall rules and local policy, and rewrites `[windows]
  sandbox` in `~/.codex/config.toml` to `"elevated"`. Its domain allowlist
  did not hold, and its sandbox user cannot read the person's profile, so
  `gh`, `glab` and a Node there do not start. It was set up on this machine
  during #146 and the config line put back to `"unelevated"`; `codex sandbox
  uninstall` removes the accounts and rules.

## Starting a program by name, and a test double for one

A program Node starts by name without a shell (`spawnSync('hc', …)`) is
found on `PATH` only as `name.com` or `name.exe`: libuv tries the bare name
only where it already has an extension, then appends `.com`, then `.exe`, and
never reads `PATHEXT` (libuv v1.x `de4c860`, `src/win/process.c`
`search_path`). So a `.cmd` shim or a `#!node` script named `hc` is never
started, and a test double for such a program has to be an `.exe`.

`thegraph-herdr/scripts/worker.test.mjs` builds one: a small C# launcher,
compiled at test time with .NET Framework 4's
`%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe`, runs `node` on the
`.cjs` file beside it with the command line it was given. Measured on the
`windows-latest` runner (#187, skill-scripts runs 46645741984 and
46650895205): `csc.exe` was there, and the launcher passed its arguments,
standard input and output, and exit code through. Where `csc.exe` is missing
the test file fails rather than skipping. Not measured on this machine.

## A `claude` that nvm retired

`hc run` finds `claude` on the PATH of the `herdr-core` daemon. Where npm
installed it under nvm for Windows 2, that is nvm's shim folder. A shim that is
gone there stops every `thegraph-herdr` worker from starting (`spawn_failed:
cannot start "claude": claude: not found on PATH`), while the conductor's own
shell may still find `claude`, since its PATH also holds node's install folder.

Seen once, on 2026-12-22 (Windows 11, nvm 2.0.1): the shim folder held
`claude.exe.nvm-retired-…` and no `claude.exe`, hours after workers had started
normally. npm's `claude` files had been rewritten that afternoon, so a Claude
Code auto-update is the likely cause; that is read from the times, not
reproduced.

`nvm reshim` linked `claude.exe` again and the next worker started. It changes
the machine, so a session asks before running it. nvm for Windows 1.2.2 has no
`reshim` command (its usage text, 2026-12-23), and a `claude` from Claude
Code's own installer (`~/.local/bin`) does not go through nvm.

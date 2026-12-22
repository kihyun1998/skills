# check-it — what a review's hook refuses

Read this where a review's shell call was refused and why matters, where a
hook failed, or before changing the review rules. `check-it`'s *Briefing the
fresh agents* in [SKILL.md](SKILL.md) points here.

**No review starts a model run** (#123, #131), and none writes to a tracker
(#146): each runner's hook holds it to both, deciding a shell call with
[scripts/model-run-check.mjs](scripts/model-run-check.mjs), which refuses five
kinds of call:

- one that starts an AI CLI: `claude`, `codex`, `agy` or `gemini` (#131,
  #143);
- one whose working directory is inside the reviewed repository and that is not
  a read (`git diff`, `log`, `show`, `status` and the like, `cat`, `grep`,
  `rg`, `ls`, `head`, `sed` that only prints a line range), and one that
  writes a path inside it from anywhere, through `rm`, `mv`, a copy's
  destination, `git --output` or a redirection, each with *run it in your copy*
  (#143), and one from anywhere that is not a read and has an argument naming a
  path inside it, with *point it at your copy* (#147): `make -C`, `npm
  --prefix`, `curl -o`, `cargo --manifest-path`, a `--flag=<path>`,
  `/flag:<path>` or `-o<path>` value (bundled short options too), a
  wrapper's own options (`env -C`, `npm exec --prefix`), the program's own
  path, a `git` command that is not a read, and an absolute path written in
  inline code (`node -e`, `python -c`), spaces in it included. The reviewed repository is the git root of the session's project
  folder, or of the call's working directory where that is not set, with every
  worktree of it: those `git worktree list` names and anything under
  `<root>.worktrees/`. `git` is judged where `-C`, `--git-dir` or
  `--work-tree` points. A `cd` moves where the rest runs only when a failed
  one would stop it: joined with `&&`, or in PowerShell `Set-Location …
  -ErrorAction Stop`; after `;` or a new line the rest is judged where it
  started as well. A variable the command sets (`export`, `$env:`) is read as
  set, and `${VAR:?}` as `${VAR}` (#195). In PowerShell `$VAR` and `${VAR}`
  are PowerShell variables, read only where the command sets them, the
  environment is `$env:VAR`, and `${VAR:?}` names a drive-qualified variable,
  so none of them is taken from the environment. A path it cannot place (an unset variable, `cd -`, a writer whose
  paths come from `xargs`, an argument of a non-read that starts as a path
  does, with `$VAR`, `~`, `%X%`, a drive or a `/`, and cannot be
  expanded) is refused; an argument it cannot expand that does not start so,
  such as inline code or a URL with a `$` in it, is not. A PowerShell command is read with
  PowerShell's quoting, where a backslash is a character. A tracker read
  (below) is a read here;
- one that runs `gh` or `glab` for anything but a tracker read, from anywhere
  (#146). A read is `issue` or `pr`/`mr` with `view`, `list`, `status`,
  `diff` or `checks` (`-R`/`--repo` and its value skipped wherever they
  stand), `gh api` or `glab api` whose method is GET, read as gh reads it,
  the last `-X`/`--method` winning and `-iX` clusters unpacked, with no
  field or `--input`, and `gh api graphql` with a `query=` field that names
  no `mutation` or `subscription`. Everything else, an alias and `gh auth
  token` included, is refused;
- one that kills processes by image name (#144): `pkill`, `killall`,
  `taskkill` with `/IM` or an `IMAGENAME` filter (`//IM` in Git Bash too),
  `Stop-Process -Name` (and `spps`, `kill -Name`), `Get-Process` by name piped
  through any stages to `Stop-Process`, and `wmic process` by name. This is the
  one list;
- one that rewrites a run's ledger instead of appending to it (#138), a file
  named `made.md` or `<repo>-<yyyymmdd>-<hhmm>-<8 hex>.md.made.md` (the run
  sheet's name as `thegraph` gives it, with `.made.md` added), and no file of
  any other name (#182): a `Write`, `Edit` or `NotebookEdit` on it,
  and in a shell a redirection with `>`, `>|`, `&>` or `>&` to a file,
  `rm`, `mv`, a copy's destination, `sed -i`, `sort -o`, `perl -i` or
  `ruby -i`, `Set-Content`, `Clear-Content`, `tee` or `Out-File` without
  its append switch (a PowerShell `-Path:<path>` read as `-Path <path>`),
  inline code (`node -e`, `python -c` and the like) whose code names it, and a
  PowerShell method call that takes it as an argument. `>>`, `Add-Content`,
  `tee -a`, `Out-File -Append`, a read, and its path handed to a script or
  set in a variable pass. A path with a glob, a brace, a variable or a
  command substitution in its file name cannot be read as written, so one
  ending `made.md` is taken for a ledger (`rm <dir>/*.made.md`). A
  `thegraph-herdr`
  worker's hook ([scripts/no-image-kill.mjs](scripts/no-image-kill.mjs) on
  Claude Code, [`codex-hook.mjs`](../thegraph-herdr/scripts/codex-hook.mjs) on
  Codex, which reads an `apply_patch` call's files as a `Write`) holds this
  rule, the kill rule and one more, which a review's does not: it refuses a kill
  by number (`kill`, `taskkill /PID`, `Stop-Process -Id`, `wmic process`) of
  the worker's own process or any it runs under, and one whose number is not
  written in the command, since which process it ends cannot be told. `$!`, a
  variable set from it and a `Start-Process -PassThru` variable's `.Id` pass, as
  does `kill -0`. A kill from inline code (`node -e`, `python -c`) is not read.

The hook runs the `node` the script itself runs on, named by its absolute path
in the hook the script writes for the run, so it needs no `node` on the hook
shell's `PATH` (#206). The hook is set to block the call when it fails or
times out, so a missing or broken script refuses rather than lets through
(#173). A review whose shell
calls were refused that way says so in its report, and `check-it`'s result
names it as run without a shell (*Briefing the fresh agents* in
[SKILL.md](SKILL.md)).
**A limit** (#147): where
`CLAUDE_PROJECT_DIR` does not reach the hook, the repository is found from the
call's working directory, so a reviewer whose shell stays in a copy holding its
own `.git` gets that copy read-only. The error is a refusal, and Claude Code
resets a `cd` outside the project to its root
([mods/ENGINE-NOTES.md](../mods/ENGINE-NOTES.md)), so the working directory is
the repository in the usual case. The variable was empty in a reviewer's REPL
shell in #147's probe; whether the hook process receives it is not measured. It reads the command's text, so
it catches a name or a path written in the command itself, and not one reached
from a script file, another interpreter, a variable, an encoded command or a
renamed copy, nor a repository path written another way (escaped, globbed,
braced, drive-relative, `file:///`, `\\?\`, or built from pieces), reached
through a symbolic link, or deleted as the source of a move-like copy option
(`rsync --remove-source-files`, `tar --remove-files`, `robocopy /MOVE`): limits
of reading text, accepted with #131's renamed copy (#147).

# cargo — less debug info in every dev build on the machine

Every Rust repository on a machine builds its dev profile with line tables only
for its own crates and no debug info for its dependencies. The settings live in
[`cargo-config.toml`](cargo-config.toml), and each machine's
`~/.cargo/config.toml` includes that file, so a change here reaches every
machine with a pull.

## Current setting

```toml
[profile.dev]
debug = "line-tables-only"

[profile.dev.package."*"]
debug = false

[profile.debugging]
inherits = "dev"
debug = true
```

It is the Cargo book's own recommendation, as written in *Optimizing Build
Performance* (doc.rust-lang.org/cargo/guide/build-performance.html, read on
2026-12-16): faster code generation, faster link times and a smaller `target`,
at the cost of a full rebuild for a good debugger session. That rebuild is
`cargo build --profile debugging`. Measured on a scratch crate (Rust 1.96.0):
under `debugging` the workspace's own crates get full debug info
(`-C debuginfo=2`) and the dependencies still get none, because `debugging`
inherits dev's `package."*"` table too. Stepping into a dependency needs
`[profile.debugging.package."*"] debug = true`; it was left out on purpose.

## Install

```sh
./scripts/install-cargo.sh         # Git Bash / macOS / Linux; --dry-run
```

It writes `~/.cargo/config.toml` (or `$CARGO_HOME/config.toml`) holding only the
include line when there is none, and puts the line above what is there when there
is one. A file with its own `include` list is left alone and the entry to add is
printed. A second run changes nothing.

## Why a user-level include, not each repository's `Cargo.toml`

- A `[profile]` in a Cargo config file overrides the same keys in `Cargo.toml`
  and leaves the others (Cargo reference, *config* and *profiles*). On the
  scratch crate a `Cargo.toml` `opt-level = 3` for one dependency stayed while
  its debug info went. So a repository's own settings stay: `justssh`'s
  optimised crypto crates, `penterm`'s `ironrdp-egfx`, `IronRDP`'s
  `opt-level = 1`. None of the thirteen Rust repositories under `D:\github`
  set the dev profile's `debug` (checked 2026-12-16).
- Three of them are not only the maintainer's: `IronRDP` is a fork of
  Devolutions', `sspi-rs` is Devolutions' own, and `penterm` is a company
  repository. A `Cargo.toml` change there would reach upstream or every other
  developer.
- `include` is stable Cargo (Rust 1.96.0) and takes an absolute path; both
  were tried on a scratch crate. A link to one shared `config.toml`, as
  `CLAUDE.md` is linked, would leave no room for a value that differs per
  machine.

What this does not reach: another machine before the script has run there, and
CI.

## What set it off

On 2026-12-16 this Windows machine (28 logical CPUs, 64 GB) had 15 to 27 `claude.exe` processes
running under Herdr, and a background job was stopped for low memory. In a 60-second sample two `penterm` builds ran at once, a debug
build in one worktree and a release build: the Rust processes held
4.4 to 9.9 GB together, one `link.exe` up to 5.07 GB and one `rustc` 3.23 GB.

## Not set: `build.jobs`

Cargo runs up to one compiler per logical CPU by default (Cargo reference,
`build.jobs`), and the Cargo book recommends no lower value. Several builds at
once on this machine may each start 28. A lower cap slows a build that runs
alone, most of all a build from scratch, where many dependencies compile side by
side. It stays unset until a from-scratch `penterm` build has been timed at the
default and at 12, and it would be a per-machine value in `~/.cargo/config.toml`,
not in the shared file, since the need depends on how many sessions a machine
runs.

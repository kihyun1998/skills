# ADR-0104 — `ki-skills/` holds own copies of upstream skills, beside the originals

> **Amended by [ADR-0105](0105-the-catalog-calls-the-ki-copies-and-upstream-is-reference-only.md).**
> The coexistence call below is superseded: the upstream skills are no longer
> installed, and the catalog calls the `ki-` copies. Both of the reopening grounds
> below came true (#137). The other calls stand: a folder of its own kind, only the
> names among the copies renamed, and the commit only, with no sync script.
>
> **Amended for kihyun1998/skills#160.** `ki-setup` no longer writes the same files
> as upstream: it makes `AGENTS.md` the canonical guidance file, as #154's decision 12
> settled. A copy changed beyond names says what and why in `ki-skills/UPSTREAM.md`.
>
> **Amended for kihyun1998/skills#135.** The "no sync script" call is superseded:
> `sync-ki`, run by hand, brings the copies up to a later upstream commit with a tested
> script, and the base commit in `ki-skills/UPSTREAM.md` moves with it. The copies still
> take only what upstream holds at a commit, and the script commits nothing.
>
> **Amended for kihyun1998/skills#134.** "Only the names among the copies renamed" no
> longer holds for `ki-setup`: it brings a repository's earlier setup, upstream's or its
> own, to its current form, keeping what was written there by hand, as `ki-skills/UPSTREAM.md`
> records. `ki-teach` joins the copies, from the base commit, names only.

**Status:** accepted.

`ki-skills/` is a new top-level folder holding this repository's own copies of fourteen
skills from mattpocock/skills, each named `ki-<name>` (`setup-matt-pocock-skills` is
`ki-setup`). They are copied byte for byte at one commit, and changed only where a copy
names itself or another of the fourteen, so the set calls itself. `ki-skills/UPSTREAM.md`
holds the commit, every file that differs and how to read upstream's changes since.
`scripts/install-skills.sh` links each `ki-skills/<name>` as it links a top-level skill.

## The calls, and whose they were

The maintainer's, in issue #133's grilling and at its confirm stop (2026-11-23):

- **Coexist under a prefix, not replace.** The upstream skills stay installed by hand under
  their own names, and the copies sit beside them as `ki-*`, so changing a copy never
  changes what an upstream name loads, and this catalog's own skills keep calling the
  upstream names (`make-it` calls `tdd`, `design-it` calls `prototype`).
- **A folder of its own kind.** `ki-skills/` rather than fourteen more top-level folders,
  as `herdr-mods/` is its own kind (ADR-0101): they are fourteen copies of one upstream
  at one commit, renamed under a prefix and installed beside the very skills they copy,
  which no top-level skill is. The two vendored formal-verification skills also keep an
  `UPSTREAM.md` and a `LICENSE`, but keep their upstream names and replace nothing.
- **Only the names among the fourteen are renamed.** Other upstream names the copies use
  (`wayfinder`, `improve-codebase-architecture`) stay and are declared in
  `docs/agents/skill-dependencies.md`.
- **Nothing that was not upstream at the commit; the commit only, no sync script;**
  `ki-setup` writes the same files as upstream for now.

## What would reopen it

- Wanting the catalog's own skills to call the `ki-` copies instead of the upstream ones.
- The upstream skills no longer installed by hand, which removes the reason for the prefix.

# `plans/` — Slice plans

Per-slice planning artifacts. One subdirectory per roadmap slice; inside each subdirectory, an `AGENT_INIT.md` to orient an agent and numbered task files that each map to one single-responsibility PR.

## Layout

```
plans/
├── README.md                       # this file
└── slice-N-<short-slug>/
    ├── AGENT_INIT.md               # primer: goal, constraints, task order, references
    ├── 01-<task-slug>.md           # task 1 — one PR's worth of work
    ├── 02-<task-slug>.md           # task 2 — one PR's worth of work
    └── ...
```

## Conventions

- **One slice per directory.** Directory name = `slice-<roadmap-number>-<kebab-slug>` matching the [`ROADMAP.md`](../ROADMAP.md) entry.
- **`AGENT_INIT.md` is the entry point.** An agent assigned to the slice reads it first; it links to the architecture rules, the relevant `src/**/CLAUDE.md`, and the task files in order.
- **Numbered task files are the unit of work.** Each file describes scope tight enough to land as one PR: a paragraph of goal, a file list, acceptance criteria, and any tests required. Sequential numbering (`01-…`, `02-…`) implies execution order.
- **Out-of-scope is explicit.** Task files name what's deliberately deferred so an agent doesn't expand the diff.
- **Plans are durable, not retrospective.** Update a task file _before_ you change the work it describes. After the slice ships, leave the directory in place as a record of intent.

## Lifecycle

| When                    | Action                                                                                        |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| Starting a slice        | Create the subdir, write `AGENT_INIT.md` + task files, flip the ROADMAP row to 🟡             |
| A task ships            | Append `**Shipped:** <commit>` to its file (no rewriting history)                             |
| Scope changes mid-slice | Edit the relevant task file; if a task is dropped, mark it `_(dropped)_` rather than deleting |
| The slice ships         | Flip the ROADMAP row to ✅ with merge commit(s); leave the plan dir as-is                     |

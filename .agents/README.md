# `.agents/` — Reference Library

A library of long-form, cross-cutting knowledge about this codebase. **This directory is discovered via links from nested `CLAUDE.md` files and from `.claude/rules/` files**, not by any custom hook or path-mirror magic.

## Why this exists

Nested `CLAUDE.md` files are Claude Code's native mechanism for attaching durable context to a directory — they auto-load when an agent operates in that directory. Not every piece of knowledge belongs inline, though:

- **Too big** to inline without dominating the directory's context window
- **Cross-cutting** — relevant to multiple directories
- **Deep-reference material** the agent only needs when a specific question comes up

Those entries live here. Each one is linked from the nearest-relevant `CLAUDE.md` (or rule file) so an agent is pointed to it when the area becomes relevant.

## Relationship to `.claude/rules/`

| Layer         | Location         | What it is                                                 | How it's loaded                                                                   |
| ------------- | ---------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------- |
| **Policy**    | `.claude/rules/` | Short, prescriptive constraints ("do this, don't do that") | Path-scoped auto-load                                                             |
| **Knowledge** | `.agents/`       | Long-form invariants, gotchas, deep dives, worked examples | Lazy — agents `Read` an entry when a nested `CLAUDE.md` or rule file points to it |

Rules are the _what_; `.agents/` entries are the _why, how, and gotcha_. They are complementary — a rule file may link to an `.agents/` entry for full context, and an `.agents/` entry may quote a rule file for the enforceable policy.

## How an agent finds anything here

1. Agent operates in a directory → Claude Code auto-loads that directory's `CLAUDE.md` (and any parent `CLAUDE.md` files)
2. That `CLAUDE.md` names the invariants/gotchas/conventions most relevant to the directory and links to full entries in `.agents/`
3. Agent `Read`s the linked entry when the question calls for it

No magic. No hook. Just native CLAUDE.md auto-loading + explicit links.

## Directory layout

```
.agents/
├── README.md            # this file (index + conventions)
├── _backlog.md          # entries identified but not yet written, plus planned skills
├── invariants/          # cross-system rules that always hold
├── gotchas/             # pitfalls, silent-failure modes, order-of-operations traps
├── conventions/         # architectural conventions with narrative + worked examples
├── reference/           # framework deep dives, technical reference docs
└── strategy/            # product direction and constraints to preserve now
```

Directories are created when the first entry is added. None of the subdirectories exist yet — this codebase is new.

## Companion mechanisms

- **Nested `CLAUDE.md`** (root `CLAUDE.md`, plus per-area `CLAUDE.md` files as the project grows) — the index that points here.
- **`.claude/rules/`** — path-scoped policy. Rule files link to `.agents/` entries for long-form context.
- **Skills** (`.claude/skills/*/SKILL.md`) — task-triggered procedures. Large runbooks that are genuinely task-scoped live as skills, not here. Current skills: `capture-learning`, `security-audit`.

## Entry format

```markdown
---
topic: <kebab-case identifier> # or `mirrors: path/to/source` for per-file deep dives
last_verified: YYYY-MM-DD
source: path/to/source/doc.md # where the original knowledge lived, if any
related:
  - .agents/<sibling-entry>.md
  - .claude/rules/<rule>.md
---

# Title

## Invariants

- …

## Gotchas

- …

## Key references

- `src/…/file.ts:line`
- `.claude/rules/…`
```

- **`last_verified`** — date the claims were last checked against code. Update opportunistically when you re-verify during real work. Entries older than ~3 months should be treated as suspect.
- **`related`** — siblings worth following. Not auto-traversed; your judgment.

## The development loop

The KB has two touch points today:

1. **Post-investigation — `/capture-learning`.** After a non-trivial task (or when the user says "capture this"), this skill classifies the learning (policy rule, `.agents/` entry, inline `CLAUDE.md` note, or new skill), drafts it with frontmatter, and adds the mandatory inbound link so the entry is discoverable.
2. **Manual capture.** Anyone can write an entry by hand following the entry format above — the skill exists to enforce discipline, not to gatekeep.

Either way:

- **Inbound links are mandatory.** An `.agents/` entry with no link from a `CLAUDE.md`, rule file, or skill is invisible.
- **Verify opportunistically.** Update `last_verified` when you touch an area during real work.

## What to write vs. skip

**Write:**

- Invariants that hold across the system
- Gotchas that cause wrong turns (latent bugs, silent-failure modes, order-of-operations pitfalls)
- Non-obvious decisions with historical reasoning
- Deprecations in flight

**Skip:**

- File paths, class hierarchies, field enumerations (derivable via grep)
- Generic framework conventions (belongs in `.claude/rules/` as policy, or in the framework's own docs)
- Ephemeral task state, PR descriptions

Rule of thumb: if the entry wouldn't have saved you time on the last 3 problems in this area, it isn't earning its keep.

## See also

- `/CLAUDE.md` — root orientation + links to nested `CLAUDE.md` files and rule files
- `.claude/rules/` — path-scoped policy (auto-loaded)
- `_backlog.md` — entries identified but not yet written, and planned skills

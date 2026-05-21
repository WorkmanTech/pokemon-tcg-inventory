---
name: capture-learning
description: >-
  Capture a learning — a non-obvious fact, gotcha, invariant, convention, or
  reference — into this project's knowledge base. Use when the user says
  "capture this" / "document this" / "save this learning", when a non-trivial
  investigation reveals something worth preserving, or when you discover an
  undocumented invariant. Chooses the right tier (append to `.claude/rules/`,
  new `.agents/` entry, inline nested `CLAUDE.md` note, or new skill), drafts
  the entry with frontmatter, and adds the mandatory inbound link so future
  agents can find it.
---

# Capture Learning

Formalizes the growth loop for this project's agent knowledge base. Without this skill, institutional knowledge depends on each agent remembering to capture it ad-hoc — this makes capture consistent and ensures every new entry is actually discoverable.

## When to invoke

- User explicitly asks: "capture this", "document this", "save this"
- After any non-trivial investigation where you discovered a non-obvious fact
- When you hit a gotcha mid-task that isn't already in the KB
- When a code area lacks nested `CLAUDE.md` coverage and the current task exposed that
- When a rule file would benefit from a new bullet you had to reason out from scratch
- When a tradeoff decision is made that future agents shouldn't re-litigate

## When NOT to invoke

- For things derivable in one `grep` (type hierarchies, file paths, field lists, function signatures)
- For ephemeral task state (PR descriptions, commit messages, conversation context)
- For restating framework conventions (Next.js App Router defaults, React basics, Tailwind basics — those belong in the framework's own docs)
- When the content belongs in a PR description, not durable knowledge
- When the claim is speculative — verify against code first, capture second

---

## The three-layer KB

Before classifying, know the layers. Learnings can land in any of them.

| Layer         | Where                | What it is                                                   | How it's loaded                                     |
| ------------- | -------------------- | ------------------------------------------------------------ | --------------------------------------------------- |
| **Policy**    | `.claude/rules/*.md` | Short, prescriptive constraints ("do X, don't do Y")         | Path-scoped auto-load                               |
| **Knowledge** | `.agents/**/*.md`    | Long-form invariants, gotchas, deep dives, worked examples   | Lazy — linked from nested `CLAUDE.md` or rule files |
| **Index**     | nested `CLAUDE.md`   | Per-directory pointer to relevant rules + `.agents/` entries | Auto-loads when operating in that directory         |

A learning that is a short prescriptive rule belongs in a `.claude/rules/` file (usually an existing one — append a bullet). A learning that needs narrative, _why_, gotchas, or worked examples belongs in `.agents/`. A learning that applies to a whole directory and nothing narrower can go inline in that `CLAUDE.md`.

---

## Phase 1: Classify the learning

State the learning in one sentence. Then determine its **type** and **home**. Work with the user to confirm — do not auto-commit the classification.

| Type of learning                                                 | Home                                                                        |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Short prescriptive rule that fits existing policy                | Append bullet to existing `.claude/rules/<area>.md`                         |
| New policy area not covered by existing rules                    | New `.claude/rules/<name>.md` — rare; prefer extending existing rules first |
| Cross-system invariant (always true, load-bearing)               | `.agents/invariants/<name>.md`                                              |
| Gotcha / pitfall / silent-failure mode                           | `.agents/gotchas/<name>.md`                                                 |
| Architectural convention with narrative and worked examples      | `.agents/conventions/<name>.md`                                             |
| Framework reference / deep dive / worked examples of a policy    | `.agents/reference/<name>.md`                                               |
| Per-module deep dive (mirrors a single file)                     | `.agents/src/<path>/<name>.md`                                              |
| Product-direction constraint to preserve today                   | `.agents/strategy/<name>.md`                                                |
| Task-triggered procedure (someone invokes it as a discrete task) | New skill at `.claude/skills/<name>/SKILL.md`                               |
| Directory-level fact (applies to many files in one dir)          | Inline in that directory's `CLAUDE.md`                                      |

**Rule of thumb for deciding tier:**

- Task-triggered ("walk me through X") → skill
- Always-true rule, 1–3 sentences, prescriptive → append to a `.claude/rules/` file
- Narrative, gotchas, worked examples, "why" matters → `.agents/` entry
- Tied to one specific file → per-file deep dive under `.agents/src/`
- Tied to one directory as a whole → inline in that directory's `CLAUDE.md`

---

## Phase 2: Duplicate check

Before drafting, search for existing entries on the same topic:

```bash
grep -rli "<topic-keyword>" .agents/ .claude/rules/ .claude/skills/ CLAUDE.md src/**/CLAUDE.md 2>/dev/null
```

Also grep by specific class/method/identifier mentioned in the learning:

```bash
grep -rl "FunctionOrTypeOrIdentifierName" .agents/ .claude/rules/ .claude/skills/ CLAUDE.md src/**/CLAUDE.md 2>/dev/null
```

If a relevant entry exists:

- **Update it instead of creating a duplicate.** Add the new nuance to the right section.
- Bump its `last_verified` to today.
- Confirm the entry already has an inbound link before skipping Phase 4.

Duplicate entries are worse than no entries — agents cite conflicting facts.

---

## Phase 3: Draft the entry

### `.agents/` entries (cross-cutting)

```markdown
---
topic: <kebab-case identifier>
last_verified: <YYYY-MM-DD today>
source: <ticket ref, PR #, "observation during <task>">
related:
  - .agents/<sibling-entry>.md
  - .claude/rules/<relevant-rule>.md
---

# Title

## Invariants (or Gotchas, or Key facts — match the tier)

- <fact> — <why it matters or what it prevents>

## Key references

- `src/<path>.ts:<line>` — <what lives there>
- `.claude/rules/<relevant>.md` → "<section>" — <what it authoritatively covers>
```

### Per-file deep dives (`.agents/src/**`)

Use `mirrors:` instead of `topic:` when the entry shadows a specific source file:

```markdown
---
mirrors: src/<path>.ts
last_verified: <YYYY-MM-DD>
source: <source>
related:
  - <siblings>
---

# <ModuleOrFunction>

<narrative — why this file deserves a deep dive, invariants beyond what's obvious from reading the code>
```

### Appending to a `.claude/rules/` file

Add a bullet or subsection to the right place in the rule file. Keep it terse and prescriptive — rules are policy, not narrative. If the bullet is long enough to need a _why_ or worked example, lift the full context into an `.agents/` entry and leave a short bullet in the rule file that links to it.

### New skill

Skills live at `.claude/skills/<name>/SKILL.md` with YAML frontmatter (`name`, `description`). Follow the pattern of this skill. Include clear "When to invoke" / "When NOT to invoke" sections.

### What good content looks like

**Good** — terse, actionable, _why_-focused, cites concrete code:

> Calling `neon(...)` in a route handler instead of importing `sql` from `src/lib/db.ts` instantiates a new connection per request. Under Vercel's serverless concurrency this exhausts Neon's connection pool within minutes during a traffic spike — and there's no error in dev because cold starts hide it. Always import the singleton from `src/lib/db.ts`. See `src/lib/db.ts:7`.

**Bad** — restating framework facts, no novelty, no pointer:

> Next.js uses the App Router. Routes live in `src/app/`.

---

## Phase 4: Add the MANDATORY inbound link

Every new `.agents/` entry must have at least one inbound link from a `CLAUDE.md`, rule file, or skill. **Without an inbound link, the entry is invisible — this defeats the whole point of capturing it.**

| Entry type                      | Link from (preferred homes)                                                                                            |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `.agents/invariants/*.md`       | Every area `CLAUDE.md` the invariant applies to; for cross-cutting invariants, also the relevant `.claude/rules/` file |
| `.agents/gotchas/*.md`          | Nearest-area `CLAUDE.md` + any rule file whose policy the gotcha complicates                                           |
| `.agents/conventions/*.md`      | Area `CLAUDE.md` + the rule file that states the policy (rule = policy; `.agents/` entry = deep dive)                  |
| `.agents/reference/*.md`        | Area `CLAUDE.md`, or root `CLAUDE.md`'s reference-docs table if framework-wide                                         |
| `.agents/strategy/*.md`         | Root `CLAUDE.md` + relevant area `CLAUDE.md`                                                                           |
| `.agents/src/**/*.md`           | The nearest area `CLAUDE.md` (per-module pointer list)                                                                 |
| New `.claude/rules/*.md`        | Root `CLAUDE.md` rules list                                                                                            |
| New `.claude/skills/*/SKILL.md` | Root `CLAUDE.md` skills list (if user-invocable) + any related skills' "Related" section                               |

**Prefer the deepest-specialization `CLAUDE.md` when one exists.** Parent `CLAUDE.md` files auto-load when an agent operates in a descendant, so linking from the narrower home gives the entry its best discovery-to-noise ratio.

Use **full paths** in links (e.g. `.agents/gotchas/<name>.md`, not `<name>.md`) so any future orphan audit can detect them.

**The new entry's own `related:` frontmatter does NOT count as an inbound link.** Related entries are only discoverable to agents who already reached the current entry. Inbound links from `CLAUDE.md` / rules / skills are the discovery mechanism.

---

## Phase 5: Confirm with the user

Before writing anything, show:

1. **The draft entry** (full text, ready to write)
2. **Where it will live** (exact path)
3. **Which `CLAUDE.md`(s), rule file(s), or skill(s) get the inbound link** (and what the link text will be)
4. **Any existing entries being updated instead of created** (with the diff)

Wait for approval. Nested `CLAUDE.md` files, rule files, and skills are committed to the repo and affect every agent run — unexpected edits have blast radius.

---

## Phase 6: Write

Once approved:

1. Write (or update) the entry
2. Edit the chosen `CLAUDE.md`(s), rule file(s), or skill(s) to add the inbound link
3. Bump `last_verified: <today>` on any existing `.agents/` entries you consulted and re-verified during the investigation — opportunistic verification is the main defense against KB rot

---

## Phase 7: Backlog hygiene (if applicable)

If the learning points to follow-up work (e.g., "this whole area needs deep-dive entries" or "we should build X skill"), add a note to `.agents/_backlog.md`. Don't block Phase 6 on this.

---

## Related

- `.agents/README.md` — the KB conventions this skill enforces
- `.agents/_backlog.md` — planned entries and skills

# Documentation

Canonical, browsable reference docs for the Pokemon Cards Inventory app. Both humans and Claude Code agents read from here.

## Relationship to the other knowledge layers

| Layer                    | Lives at             | Purpose                                                | Loads when                                            |
| ------------------------ | -------------------- | ------------------------------------------------------ | ----------------------------------------------------- |
| **`docs/`** _(this dir)_ | `docs/**`            | Long-form canonical reference: schema, services, flows | Read on demand; humans browse it, agents follow links |
| `CLAUDE.md` files        | one per dir          | Per-directory agent index — file map + invariants      | Auto-loaded when an agent operates in that dir        |
| `.claude/rules/`         | `.claude/rules/*.md` | Path-scoped policy (short, prescriptive)               | Auto-loaded based on which files an agent touches     |
| `.agents/`               | `.agents/**/*.md`    | Gotchas, deep dives, narrative-with-why                | Lazy — discovered via links from `CLAUDE.md` / rules  |

Rough rule of thumb:

- A reference that someone might want to **browse top-to-bottom** → `docs/`.
- A reference an agent only needs **when it's working in a specific area** → `CLAUDE.md` or `.claude/rules/`.
- A **gotcha** or non-obvious trap → `.agents/gotchas/`.
- A **decision rationale** with worked examples → `.agents/conventions/` or `.agents/reference/`.

Don't duplicate. If a fact lives in `docs/`, link to it from the other layers rather than copy-pasting.

## Layout

```
docs/
├── README.md                    # this file
├── database/
│   ├── schema.md                # tables, columns, FKs, indexes, types
│   └── migrations.md            # workflow + dev-branch policy
└── services/
    ├── pokemontcg.md            # API contract + cached fields
    └── claude-vision.md         # vision prompt + output shape
```

New top-level subdirectories appear as new system areas land — e.g. `docs/admin/`, `docs/flows/`, `docs/deployment/`. Keep the tree shallow until you have at least 2-3 docs in a category.

## Conventions

- **One topic per file.** If a doc grows past ~300 lines, split it.
- **Link to source.** When documenting a table, function, env var, or API contract, include `path/to/file.ts:LINE` so readers can jump straight to the implementation.
- **Mermaid for diagrams.** GitHub renders it natively; do not commit rendered PNGs.
- **Don't restate framework basics.** Link to Next.js / Drizzle / Anthropic docs rather than re-explaining them. Document what's specific to _this_ app.
- **Update on real change, not speculatively.** A doc that drifts from reality is worse than no doc. If you delete a feature, delete its doc.
- **Date or version anything that decays.** External API contracts especially — note the date you last verified the shape.

## Index

### Database

- [`database/schema.md`](database/schema.md) — three tables (`cards`, `inventories`, `inventory_cards`), columns, relationships, indexes, type aliases, common query patterns.
- [`database/migrations.md`](database/migrations.md) — `db:generate` → `db:migrate` workflow, shared dev-branch policy, destructive-change coordination.

### Services

- [`services/pokemontcg.md`](services/pokemontcg.md) — pokemontcg.io API: endpoints used, fields cached, rate limits, freshness window.
- [`services/claude-vision.md`](services/claude-vision.md) — Claude Sonnet 4.6 vision call for card identification: model, prompt contract, output shape, prompt caching.

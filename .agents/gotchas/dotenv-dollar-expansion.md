---
topic: dotenv-dollar-expansion
last_verified: 2026-05-23
source: observation during PR3 auth-hardening rollout (#3)
related:
  - .agents/gotchas/drizzle-kit-cli.md
  - .claude/rules/architecture.md
---

# Dotenv variable expansion eats every `$NAME` in .env values

Next.js's `@next/env` loader runs `dotenv` + `dotenv-expand` on every `.env*` file. `dotenv-expand` interpolates `$NAME` and `${NAME}` references inside values **regardless of the quote style** — single quotes do NOT prevent it, unlike shell semantics.

This silently corrupts any value containing literal `$` characters. The most common bite is argon2- or base64-style secrets whose serialization uses `$` as a separator.

## The surprise

All three forms below corrupt the value identically:

```
ADMIN_PASSWORD_HASH="$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>"
ADMIN_PASSWORD_HASH='$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>'
ADMIN_PASSWORD_HASH=$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>
```

Each `$argon2id`, `$v`, `$m`, `$<salt>`, `$<hash>` segment expands to an empty string (undefined variables), leaving `=19=19456,t=2,p=1`. The argon2 verify call then returns false — `loginAction` catches it and redirects to `/admin/login?error=1` with no logged cause. The failure is silent at the env layer.

## The fix

Escape each `$` with `\$`:

```
ADMIN_PASSWORD_HASH='\$argon2id\$v=19\$m=19456,t=2,p=1\$<salt>\$<hash>'
```

`dotenv-expand` recognizes `\$` via a negative-lookbehind regex (`(?<!\\)\$`) and un-escapes back to `$` at load time. By the time `process.env.X` is read, the value is the original. Quote style doesn't matter once the escapes are in place.

## Why "I tried single quotes and it didn't help"

The dotenv docs imply single-quoted values are stored literally, which is true at the dotenv layer. But `dotenv-expand` runs AFTER dotenv parses, on the already-parsed string, and doesn't know what quotes the source line used. So expansion runs regardless. This diverges from shell semantics and is a known dotenv-expand behavior.

## Verification

Reproducible test (re-run if Next ever changes env-loader behavior):

```bash
cat > /tmp/test.env <<'EOF'
DOUBLE="$x$y$z=1"
SINGLE='$x$y$z=1'
NOQUOTE=$x$y$z=1
ESCAPED='\$x\$y\$z=1'
EOF
node -e '
const { loadEnvConfig } = require("@next/env");
const fs = require("fs"); const d = "/tmp/env-test"; fs.mkdirSync(d, { recursive: true });
fs.copyFileSync("/tmp/test.env", `${d}/.env.local`);
loadEnvConfig(d);
for (const k of ["DOUBLE","SINGLE","NOQUOTE","ESCAPED"])
  console.log(k.padEnd(8), "=", JSON.stringify(process.env[k]));
'
```

Output (verified 2026-05-23):

```
DOUBLE   = "=1"
SINGLE   = "=1"
NOQUOTE  = "=1"
ESCAPED  = "$x$y$z=1"
```

## What's NOT affected

- **Vercel dashboard env-var input.** Stored literally — no dotenv processing. Production hashes go in as the bare `$argon2id$...` value with no escaping.
- **Shell `export VAR=...`** before `npm run dev`. The shell does its own interpolation but doesn't apply dotenv rules.
- Values without literal `$`. Most env vars in this project don't need this care — only argon2 hashes and similar `$`-delimited secrets.

## Helper

`scripts/hash-password.ts` emits a paste-ready line with `\$` already escaped, so generating a new hash doesn't require the operator to remember this rule.

## Key references

- `scripts/hash-password.ts:13-18` — emits the escaped line
- `.env.example:9-15` — placeholder uses the escape pattern with inline explanation
- `src/lib/auth.ts:18-22` — `getAdminPasswordHash` reads the env value (lazy)
- https://github.com/motdotla/dotenv-expand — upstream library
- https://nextjs.org/docs/app/guides/environment-variables — Next.js env loading

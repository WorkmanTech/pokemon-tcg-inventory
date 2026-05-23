import { hash } from "@node-rs/argon2";

async function main(): Promise<void> {
  const password = process.argv[2];
  if (!password) {
    console.error("Usage: npm run hash-password -- '<password>'");
    process.exit(1);
  }
  const h = await hash(password);
  console.log(h);
  // Argon2 hashes contain "$" segments. Next.js's @next/env (dotenv +
  // dotenv-expand) interpolates every $NAME inside .env values regardless of
  // quote style — single quotes do NOT prevent it. The only way to preserve
  // the value is to escape each "$" as "\$"; dotenv-expand then un-escapes
  // back to "$" at load time. Vercel's dashboard input is unaffected (no
  // dotenv on that path).
  const envEscaped = h.replace(/\$/g, "\\$");
  console.error(
    "\nPaste into .env.local (each $ escaped as \\$):\n" +
      `  ADMIN_PASSWORD_HASH='${envEscaped}'`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

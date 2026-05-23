import { hash } from "@node-rs/argon2";

async function main(): Promise<void> {
  const password = process.argv[2];
  if (!password) {
    console.error("Usage: npm run hash-password -- '<password>'");
    process.exit(1);
  }
  const h = await hash(password);
  console.log(h);
  // Argon2 hashes contain "$" segments that dotenv-expand interpolates inside
  // double-quoted .env values, silently corrupting the hash. Wrap in single
  // quotes in .env.local. Vercel's dashboard input box is unaffected.
  console.error(
    "\nWrap in SINGLE quotes when adding to .env.local:\n" +
      `  ADMIN_PASSWORD_HASH='${h}'`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

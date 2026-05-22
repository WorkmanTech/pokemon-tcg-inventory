import { hash } from "@node-rs/argon2";

async function main(): Promise<void> {
  const password = process.argv[2];
  if (!password) {
    console.error("Usage: npm run hash-password -- '<password>'");
    process.exit(1);
  }
  const h = await hash(password);
  console.log(h);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

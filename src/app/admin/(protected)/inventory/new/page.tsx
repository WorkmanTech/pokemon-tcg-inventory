import { AddCardForm } from "./AddCardForm";

export default function AddInventoryCardPage() {
  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl">
          Add card
        </h1>
        <p className="text-muted text-sm">
          Search the catalog by name, set, or number — no photo needed.
        </p>
      </header>
      <AddCardForm />
    </section>
  );
}

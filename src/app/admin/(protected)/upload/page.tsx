import { UploadForm } from "./UploadForm";

export default function UploadPage() {
  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl">
          Upload
        </h1>
        <p className="text-muted text-sm">
          Take a photo of one or more cards. We&apos;ll identify them.
        </p>
      </header>
      <UploadForm />
    </section>
  );
}

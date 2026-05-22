import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/SiteHeader";
import { isAdmin } from "@/lib/auth";

export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdmin())) {
    redirect("/admin/login");
  }

  return (
    <>
      <SiteHeader isAdmin adminArea />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-10">
        {children}
      </main>
    </>
  );
}

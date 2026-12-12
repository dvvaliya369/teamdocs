import type { Metadata } from "next";

import { DashboardHeader } from "@/components/documents/dashboard-header";
import { DashboardLists } from "@/components/documents/dashboard-lists";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Documents",
};

export default async function DocumentsPage() {
  const user = await requireUser();

  return (
    <main className="min-h-dvh bg-page px-6 py-8 sm:py-10">
      <div className="mx-auto w-full max-w-[960px]">
        <DashboardHeader user={user} />
        <DashboardLists />
      </div>
    </main>
  );
}

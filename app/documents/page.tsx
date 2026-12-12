import type { Metadata } from "next";

import { BrandMark } from "@/components/auth/brand-mark";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Documents",
};

export default async function DocumentsPage() {
  const user = await requireUser();

  return (
    <main className="min-h-dvh bg-page px-6 py-10">
      <div className="mx-auto max-w-[960px]">
        <header className="flex items-start justify-between gap-4 border-b border-line pb-5">
          <div>
            <BrandMark />
            <h1 className="mt-5 text-[24px] font-semibold tracking-[-0.02em] text-ink">
              Documents
            </h1>
            <p className="mt-1 text-[13px] text-muted">
              Signed in as {user.name} · {user.email}
            </p>
          </div>
          <SignOutButton />
        </header>

        <section className="mt-8 rounded-xl border border-dashed border-line bg-surface px-6 py-10 text-center">
          <p className="text-[14px] font-medium text-ink">
            Your session works end to end.
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-5 text-muted">
            The document list, editor, and sharing flows land here next. This
            screen is the authenticated landing page for now.
          </p>
        </section>
      </div>
    </main>
  );
}

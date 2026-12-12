import type { Metadata } from "next";

import { BrandMark } from "@/components/auth/brand-mark";
import { LoginPanel } from "@/components/auth/login-panel";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-page px-6 py-14 sm:pb-[10vh]">
      <div className="w-full max-w-[440px]">
        <BrandMark />

        <h1 className="mt-9 text-[30px] font-semibold leading-[1.15] tracking-[-0.025em] text-ink">
          Welcome to TeamDocs
        </h1>
        <p className="mt-2.5 text-[14.5px] leading-6 text-muted">
          Choose your profile to open your team workspace.
        </p>

        <div className="mt-7">
          <LoginPanel />
        </div>

        <p className="mt-9 border-t border-line pt-5 text-center text-[12px] text-muted">
          A private workspace for your team · demo sign-in
        </p>
      </div>
    </main>
  );
}

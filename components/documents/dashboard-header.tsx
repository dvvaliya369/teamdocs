import { BrandMark } from "@/components/auth/brand-mark";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Avatar } from "@/components/ui/avatar";
import type { CurrentUser } from "@/lib/auth";

export function DashboardHeader({ user }: { user: CurrentUser }) {
  return (
    <header className="flex items-center justify-between gap-4 border-b border-line pb-5">
      <BrandMark />

      <div className="flex items-center gap-3.5">
        <div className="flex items-center gap-2">
          <Avatar name={user.name} color={user.color} size={28} />
          <span className="hidden text-[13px] font-medium text-ink sm:inline">
            {user.name}
          </span>
        </div>
        <SignOutButton />
      </div>
    </header>
  );
}

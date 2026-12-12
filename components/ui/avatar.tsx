import type { CSSProperties } from "react";

import { getInitials } from "@/lib/name";

type Size = 24 | 28 | 32 | 40;

const sizeClasses: Record<Size, string> = {
  24: "size-6 text-[10px]",
  28: "size-7 text-[10.5px]",
  32: "size-8 text-[11.5px]",
  40: "size-10 text-[13px]",
};

type Props = {
  name: string;
  color: string;
  size?: Size;
  className?: string;
};

/**
 * Muted tint derived from the stored user color, so seeded hues stay readable
 * instead of rendering as saturated blocks.
 */
export function Avatar({ name, color, size = 32, className = "" }: Props) {
  const style: CSSProperties = {
    backgroundColor: `color-mix(in srgb, ${color} 14%, #ffffff)`,
    color: `color-mix(in srgb, ${color} 62%, #14201c)`,
    boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 20%, #ffffff)`,
  };

  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full font-semibold ${sizeClasses[size]} ${className}`}
      style={style}
    >
      {getInitials(name)}
    </span>
  );
}

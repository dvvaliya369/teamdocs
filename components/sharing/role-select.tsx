"use client";

import { Check, ChevronDown, Eye, PencilLine } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";

import type { ShareRole } from "@/lib/document-rules";

type Props = {
  value: ShareRole;
  onChange: (value: ShareRole) => void;
  ariaLabel: string;
  variant?: "field" | "compact";
  align?: "left" | "right";
  disabled?: boolean;
};

const OPTIONS: Array<{
  value: ShareRole;
  label: string;
  description: string;
  Icon: typeof Eye;
}> = [
  { value: "viewer", label: "Viewer", description: "Can view", Icon: Eye },
  { value: "editor", label: "Editor", description: "Can edit", Icon: PencilLine },
];

const CLOSE_ANIMATION_MS = 150;

export function RoleSelect({
  value,
  onChange,
  ariaLabel,
  variant = "field",
  align = "left",
  disabled = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const frame = useRef<number | null>(null);

  const selected = OPTIONS.find((option) => option.value === value) ?? OPTIONS[0];

  const positionMenu = useCallback(
    (menu: HTMLDivElement) => {
      const trigger = triggerRef.current;
      if (!trigger) return;

      const rect = trigger.getBoundingClientRect();
      const width = menu.offsetWidth;
      const height = menu.offsetHeight;
      const gap = 6;
      const fitsBelow = rect.bottom + gap + height <= window.innerHeight - 8;

      const top = fitsBelow
        ? rect.bottom + gap
        : Math.max(8, rect.top - gap - height);

      let left = align === "right" ? rect.right - width : rect.left;
      left = Math.min(
        Math.max(8, left),
        Math.max(8, window.innerWidth - width - 8),
      );

      menu.style.top = `${top}px`;
      menu.style.left = `${left}px`;
      menu.style.transformOrigin = fitsBelow ? "top center" : "bottom center";
      menu.style.visibility = "visible";
    },
    [align],
  );

  const attachMenu = useCallback(
    (node: HTMLDivElement | null) => {
      menuRef.current = node;
      if (!node) return;

      positionMenu(node);

      const target =
        node.querySelector<HTMLElement>('[data-selected="true"]') ??
        node.querySelector<HTMLElement>('[role="option"]');

      target?.focus({ preventScroll: true });
    },
    [positionMenu],
  );

  const closeMenu = useCallback((returnFocus = true) => {
    setShown(false);

    if (closeTimer.current) clearTimeout(closeTimer.current);

    closeTimer.current = setTimeout(() => {
      setOpen(false);
      closeTimer.current = null;
      if (returnFocus) triggerRef.current?.focus({ preventScroll: true });
    }, CLOSE_ANIMATION_MS);
  }, []);

  const openMenu = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }

    setOpen(true);

    if (frame.current) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      setShown(true);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
      if (frame.current) cancelAnimationFrame(frame.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;

      if (
        menuRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }

      closeMenu(false);
    };

    document.addEventListener("pointerdown", onPointerDown);

    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, closeMenu]);

  useEffect(() => {
    if (!open) return;

    const update = () => {
      if (menuRef.current) positionMenu(menuRef.current);
    };

    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);

    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, positionMenu]);

  const focusOption = useCallback((index: number) => {
    const items = menuRef.current?.querySelectorAll<HTMLElement>('[role="option"]');
    if (!items || items.length === 0) return;

    const next = (index + items.length) % items.length;
    items[next]?.focus({ preventScroll: true });
  }, []);

  const handleItemKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
      switch (event.key) {
        case "ArrowDown":
          event.preventDefault();
          focusOption(index + 1);
          break;
        case "ArrowUp":
          event.preventDefault();
          focusOption(index - 1);
          break;
        case "Home":
          event.preventDefault();
          focusOption(0);
          break;
        case "End":
          event.preventDefault();
          focusOption(OPTIONS.length - 1);
          break;
        case "Escape":
          event.preventDefault();
          event.stopPropagation();
          closeMenu();
          break;
        case "Tab":
          event.preventDefault();
          closeMenu();
          break;
        default:
          break;
      }
    },
    [closeMenu, focusOption],
  );

  const triggerClasses =
    variant === "field"
      ? "inline-flex h-9 min-w-[96px] items-center justify-between gap-2 rounded-lg border border-line bg-white px-2.5 text-[12.5px] font-medium text-ink transition-colors hover:border-line-strong focus-visible:border-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/20 disabled:opacity-50"
      : "inline-flex h-8 items-center gap-1 rounded-md border border-line bg-white px-2 text-[12px] font-medium text-ink transition-colors hover:border-line-strong focus-visible:border-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/20 disabled:opacity-50";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => (open ? closeMenu() : openMenu())}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (!open) openMenu();
          }
        }}
        className={triggerClasses}
      >
        <span className="truncate">{selected.label}</span>
        <ChevronDown
          className={`size-3.5 shrink-0 text-[#9a9e99] transition-transform duration-150 motion-reduce:transition-none ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={attachMenu}
              role="listbox"
              aria-label={ariaLabel}
              data-shown={shown}
              className="td-menu fixed z-[60] w-[212px] rounded-xl border border-line bg-surface p-1 shadow-[0_12px_36px_rgba(32,35,33,0.16)]"
              style={{ top: 0, left: 0, visibility: "hidden" }}
            >
              {OPTIONS.map((option, index) => {
                const isSelected = option.value === value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    data-selected={isSelected}
                    tabIndex={-1}
                    onClick={() => {
                      onChange(option.value);
                      closeMenu();
                    }}
                    onKeyDown={(event) => handleItemKeyDown(event, index)}
                    className={[
                      "flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left outline-none transition-colors duration-100 motion-reduce:transition-none",
                      isSelected
                        ? "bg-[#eff4f1]"
                        : "hover:bg-hover focus:bg-hover",
                      "focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-accent/30",
                    ].join(" ")}
                  >
                    <span
                      className={[
                        "grid size-7 shrink-0 place-items-center rounded-md",
                        isSelected
                          ? "bg-white text-accent"
                          : "bg-[#f3f2ee] text-[#71756f]",
                      ].join(" ")}
                    >
                      <option.Icon className="size-3.5" aria-hidden="true" />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-medium text-ink">
                        {option.label}
                      </span>
                      <span className="block text-[11px] text-muted">
                        {option.description}
                      </span>
                    </span>

                    {isSelected ? (
                      <Check className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
                    ) : null}
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

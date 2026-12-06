import { ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { type ReactNode, useEffect, useRef, useState } from "react";

export function Menu({
  label,
  button,
  children,
  align = "left",
  plain = false,
  className = "",
}: {
  label: string;
  button: ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "left" | "right";
  plain?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => !box.current?.contains(event.target as globalThis.Node) && setOpen(false);
    const key = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <div ref={box} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={
          plain
            ? "block w-full rounded-full text-left"
            : "inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm whitespace-nowrap transition-colors hover:bg-sunk [&_svg]:size-4 [&_svg]:text-muted"
        }
      >
        {button}
      </button>
      {open && (
        <div
          className={`absolute top-full z-30 mt-2 w-64 rounded-2xl border border-line bg-surface p-1.5 shadow-[0_12px_32px_-12px_rgb(0_0_0/0.25)] ${align === "right" ? "right-0" : "left-0"}`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ onClick, hint, children }: { onClick: () => void; hint?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-sunk [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted"
    >
      <span className="flex flex-1 flex-wrap items-center gap-x-2.5">
        {children}
        {hint && <span className="block w-full text-xs text-muted">{hint}</span>}
      </span>
    </button>
  );
}

export function Submenu({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="relative"
      onPointerEnter={(event) => event.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && setOpen(false)}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`flex min-h-9 w-full items-center rounded-lg px-2 py-1.5 text-left text-sm hover:bg-sunk ${open ? "bg-sunk" : ""}`}
      >
        <span className="flex-1">{label}</span>
        <HugeiconsIcon icon={ArrowRight01Icon} className={`size-4 text-muted ${open ? "max-sm:rotate-90" : ""}`} />
      </button>
      {open && (
        <div className="max-sm:pl-3 sm:absolute sm:top-0 sm:right-full sm:-mt-1.5 sm:pr-2.5">
          <div className="sm:w-60 sm:rounded-2xl sm:border sm:border-line sm:bg-surface sm:p-1.5 sm:shadow-[0_12px_32px_-12px_rgb(0_0_0/0.25)]">
            {children}
          </div>
        </div>
      )}
    </div>
  );
}

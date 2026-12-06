import type { ButtonHTMLAttributes } from "react";

const tones = {
  solid: "bg-ink text-bg hover:opacity-85",
  line: "border border-line bg-surface text-ink hover:border-ink",
  quiet: "text-muted hover:text-ink hover:bg-sunk",
} as const;

export function Button({
  tone = "line",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: keyof typeof tones }) {
  return (
    <button
      type="button"
      className={`inline-flex h-9 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-4 ${tones[tone]} ${className}`}
      {...props}
    />
  );
}

export function IconButton({
  label,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-sunk hover:text-ink disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-4 ${className}`}
      {...props}
    />
  );
}

export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  className = "flex-wrap",
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <fieldset className={`flex min-w-0 gap-1 ${className}`}>
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="h-8 shrink-0 rounded-full border border-transparent px-3 text-sm text-muted transition-colors hover:text-ink aria-pressed:border-line aria-pressed:bg-surface aria-pressed:text-ink"
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}

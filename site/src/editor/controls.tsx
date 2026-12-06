import { useEditing } from "./context";

export function Slider({
  label,
  min,
  max,
  value,
  shown,
  onChange,
  className = "",
}: {
  label: string;
  min: number;
  max: number;
  value: number;
  shown?: string;
  onChange: (value: number) => void;
  className?: string;
}) {
  const { mark } = useEditing();
  return (
    <label className={`flex items-center gap-3 text-sm ${className}`}>
      <span className="shrink-0 whitespace-nowrap text-muted">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={0.05}
        value={value}
        onPointerDown={mark}
        onKeyDown={(event) => event.key.startsWith("Arrow") && !event.repeat && mark()}
        onChange={(event) => onChange(Number(event.target.value))}
        className="min-w-0 flex-1"
      />
      {shown && <span className="w-9 shrink-0 text-right text-muted tabular-nums">{shown}</span>}
    </label>
  );
}

export function Among<T extends string>({
  label,
  value,
  options,
  onChange,
  quiet = false,
  className = "",
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  quiet?: boolean;
  className?: string;
}) {
  return (
    <fieldset className={`m-0 min-w-0 border-0 p-0 text-sm ${className}`}>
      <legend className={quiet ? "sr-only" : "mb-1.5 p-0 text-muted"}>{label}</legend>
      <div className="flex gap-0.5 rounded-full bg-sunk p-1">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            className="h-8 flex-auto rounded-full px-3 font-medium whitespace-nowrap text-muted transition-colors hover:text-ink aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-sm"
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export const seconds = (value: number) => `${Math.round(value * 10) / 10}s`;

export const stopName = (index: number) => `Stop ${index + 1}`;

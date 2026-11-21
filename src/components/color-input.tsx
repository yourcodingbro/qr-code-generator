import { Label } from "@/components/ui/label";

/** Labelled native colour picker that also shows the hex value. */
export function ColorInput({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-3">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex h-9 items-center gap-2 rounded-lg border bg-input/30 px-2">
        <input
          id={id}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="size-6 cursor-pointer rounded border-0 bg-transparent p-0"
        />
        <span className="font-mono text-xs text-muted-foreground uppercase">{value}</span>
      </div>
    </div>
  );
}

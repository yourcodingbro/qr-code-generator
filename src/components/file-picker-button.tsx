import { Button } from "@/components/ui/button";

/**
 * A button-styled file chooser: a visually hidden native file input with a
 * label that looks like a button (keeps native keyboard and screen-reader support).
 */
export function FilePickerButton({
  id,
  accept,
  onChange,
  describedBy,
  disabled,
  children,
}: {
  id: string;
  accept: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  describedBy?: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <>
      <Button type="button" variant="outline" size="lg" asChild>
        <label htmlFor={id} className="cursor-pointer">
          {children}
        </label>
      </Button>
      <input
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={onChange}
        disabled={disabled}
        aria-describedby={describedBy}
      />
    </>
  );
}
